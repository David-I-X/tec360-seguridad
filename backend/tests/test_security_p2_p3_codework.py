"""
TDD Regression Suite (Codework + Securitywork Wave 2):
Cubriendo los 14 hallazgos Medium (P2) y 4 Low (P3) de .security-audit/run-1.
"""
from datetime import datetime, timedelta
import inspect
import io
import json
import os
from pathlib import Path
import re
import sys
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("SKIP_CONFIG_VALIDATION", "true")

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi import HTTPException, WebSocketDisconnect  # noqa: E402
from PIL import Image  # noqa: E402
from pydantic import ValidationError  # noqa: E402
from sqlalchemy import event  # noqa: E402
from sqlalchemy.dialects.sqlite.base import SQLiteTypeCompiler  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402
from sqlmodel import Session, SQLModel, create_engine  # noqa: E402
from starlette.datastructures import Headers, UploadFile  # noqa: E402
from starlette.requests import Request as StarletteRequest  # noqa: E402
import pytest  # noqa: E402

from app import models as _all_models  # noqa: F401, E402
from app.core.config import settings  # noqa: E402
from app.core.auth_utils import create_access_token  # noqa: E402
from app.models.course import Course, CourseQuiz, Lesson  # noqa: E402
from app.models.credit import TechnicianCredit  # noqa: E402
from app.models.push_token import PlatformEnum, PushToken, PushTokenCreate  # noqa: E402
from app.models.service import Service, ServiceStatus, ServiceType, VehicleType  # noqa: E402
from app.models.technician import Technician  # noqa: E402
from app.models.user import User  # noqa: E402
from app.models.verification import QuizAttempt, QuizQuestion, VerificationStatus  # noqa: E402
from app.schemas.course import LessonCreate, QuizSubmission, QuizSubmissionItem  # noqa: E402
from app.schemas.verification import QuizSubmitAnswer, QuizSubmitRequest  # noqa: E402
from app.services.credit_service import credit_service  # noqa: E402
from app.services.verification_service import verification_service  # noqa: E402


ROOT_DIR = Path(__file__).resolve().parent.parent.parent


def _run_async(coro):
    """Drives pure async database/handler coroutines without Windows Proactor socketpair."""
    while True:
        try:
            coro.send(None)
        except StopIteration as exc:
            return exc.value


def _make_valid_jpeg_bytes() -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (4, 4), color=(10, 20, 30))
    img.save(buf, format="JPEG")
    return buf.getvalue()


@pytest.fixture()
def sqlite_env():
    SQLiteTypeCompiler.visit_JSONB = SQLiteTypeCompiler.visit_JSON
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def _register_spatialite_stubs(dbapi_conn, _conn_record):
        for fn_name in (
            "RecoverGeometryColumn",
            "CheckSpatialMetaData",
            "AddGeometryColumn",
            "DiscardGeometryColumn",
            "CreateSpatialIndex",
            "DisableSpatialIndex",
        ):
            dbapi_conn.create_function(fn_name, -1, lambda *args: 1)
        for fn_name in ("AsEWKB", "ST_AsEWKB", "GeomFromEWKT", "ST_GeomFromEWKT"):
            dbapi_conn.create_function(fn_name, -1, lambda *args: None)

    for table in SQLModel.metadata.tables.values():
        for col in table.columns:
            if "Geometry" in repr(col.type):
                from sqlalchemy import String
                col.type = String()
        table.indexes = {
            idx
            for idx in table.indexes
            if not any("Geometry" in repr(c.type) for c in idx.columns)
            and idx.dialect_options.get("postgresql", {}).get("using") != "gist"
        }

    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        yield session, engine


def _make_user(
    session: Session,
    role: str = "client",
    phone: str | None = None,
    is_active: bool = True,
) -> User:
    u = User(
        id=uuid4(),
        email=f"w2_{uuid4().hex[:8]}@tec360.test",
        phone=phone or f"+57300{uuid4().int % 10000000:07d}",
        full_name="Usuario Wave2",
        hashed_password="secret-bcrypt-hash-value",
        role=role,
        is_active=is_active,
    )
    session.add(u)
    session.commit()
    session.refresh(u)
    return u


def _make_service(
    session: Session,
    client_user: User,
    tech_user: User | None = None,
    svc_status: ServiceStatus = ServiceStatus.pending,
) -> Service:
    s = Service(
        id=uuid4(),
        client_id=client_user.id,
        technician_id=tech_user.id if tech_user else None,
        service_type=ServiceType.gps_installation,
        vehicle_type=VehicleType.car,
        title="Instalación GPS Wave2",
        description="Prueba de seguridad",
        service_address="Calle 10 # 20-30",
        status=svc_status,
        estimated_price=300000.0,
    )
    session.add(s)
    session.commit()
    session.refresh(s)
    return s


# =========================================================================
# 1. Credits Atomicity: commit=False + FOR UPDATE + idempotent refund
# =========================================================================
def test_credit_deduct_refund_commit_false_and_no_double_refund(sqlite_env):
    session, _ = sqlite_env
    assert "commit" in inspect.signature(credit_service.deduct_for_service).parameters
    assert "commit" in inspect.signature(credit_service.refund_for_service).parameters

    tech = _make_user(session, role="technician")
    credit = TechnicianCredit(
        technician_id=tech.id,
        balance=100000.0,
        total_recharged=100000.0,
        total_consumed=0.0,
        free_services_used=3,
    )
    session.add(credit)
    session.commit()

    svc_id = str(uuid4())
    # Deduct con commit=False NO debe cerrar la transacción aún: un rollback debe revertir el saldo
    _run_async(
        credit_service.deduct_for_service(
            session=session,
            technician_id=str(tech.id),
            service_id=svc_id,
            service_amount=300000.0,
            commit=False,
        )
    )
    session.rollback()
    session.refresh(credit)
    assert credit.balance == 100000.0

    # Deduct + commit real
    _run_async(
        credit_service.deduct_for_service(
            session=session,
            technician_id=str(tech.id),
            service_id=svc_id,
            service_amount=300000.0,
            commit=False,
        )
    )
    session.commit()
    session.refresh(credit)
    assert credit.balance == 70000.0

    # Primer refund con commit=False + rollback no debe persistir
    _run_async(
        credit_service.refund_for_service(
            session=session,
            technician_id=str(tech.id),
            service_id=svc_id,
            reason="Cancelación 1",
            commit=False,
        )
    )
    session.rollback()
    session.refresh(credit)
    assert credit.balance == 70000.0

    # Refund real seguido de segundo refund duplicado: segundo debe retornar None y no sumar doble
    txn1 = _run_async(
        credit_service.refund_for_service(
            session=session,
            technician_id=str(tech.id),
            service_id=svc_id,
            reason="Cancelación 1",
            commit=True,
        )
    )
    assert txn1 is not None
    txn2 = _run_async(
        credit_service.refund_for_service(
            session=session,
            technician_id=str(tech.id),
            service_id=svc_id,
            reason="Cancelación duplicada",
            commit=True,
        )
    )
    assert txn2 is None
    session.refresh(credit)
    assert credit.balance == 100000.0

    # Verificar que callers críticos pasen commit=False y cancel_service bloquee fila
    credit_src = (ROOT_DIR / "backend/app/services/credit_service.py").read_text(encoding="utf-8")
    assert credit_src.count("with_for_update") >= 4
    for caller_path in (
        "backend/app/services/service_service.py",
        "backend/app/services/dispatch_service.py",
        "backend/app/services/quotation_service.py",
    ):
        txt = (ROOT_DIR / caller_path).read_text(encoding="utf-8")
        assert "commit=False" in txt


# =========================================================================
# 2. Courses Paywall & Duplicate Quiz Answer Guard + Safe video_url Schema
# =========================================================================
def test_course_paid_enroll_blocked_and_quiz_dedup(sqlite_env):
    from app.api import courses as courses_api

    session, _ = sqlite_env
    tech = _make_user(session, role="technician")
    paid_course = Course(
        title="Telemetría Heavy Paid",
        slug="telemetria-heavy-paid",
        category="gps_alarmas",
        difficulty="advanced",
        is_published=True,
        is_paid=True,
        price=149000.0,
        sort_order=2,
    )
    free_course = Course(
        title="Básico Libre",
        slug="basico-libre",
        category="basicos",
        difficulty="beginner",
        is_published=True,
        is_paid=False,
        price=0.0,
        sort_order=1,
    )
    session.add(paid_course)
    session.add(free_course)
    session.commit()
    session.refresh(paid_course)
    session.refresh(free_course)

    paid_lesson = Lesson(
        course_id=paid_course.id,
        title="Lección Pro",
        slug="leccion-pro",
        sort_order=1,
        is_published=True,
        is_free_preview=False,
    )
    q1 = CourseQuiz(
        course_id=free_course.id,
        question_text="P1?",
        options=["A", "B", "C", "D"],
        correct_option_index=1,
        sort_order=1,
    )
    q2 = CourseQuiz(
        course_id=free_course.id,
        question_text="P2?",
        options=["A", "B", "C", "D"],
        correct_option_index=2,
        sort_order=2,
    )
    session.add_all([paid_lesson, q1, q2])
    session.commit()

    current_user = {"id": str(tech.id), "role": "technician"}

    # No debe permitir autoinscripción gratis a curso pago
    with pytest.raises(HTTPException) as enroll_exc:
        _run_async(courses_api.enroll_course(slug=paid_course.slug, session=session, current_user=current_user))
    assert enroll_exc.value.status_code in (402, 403)

    # No debe auto-inscribir al marcar lección de curso pago
    with pytest.raises(HTTPException) as comp_exc:
        _run_async(
            courses_api.mark_lesson_complete(
                slug=paid_course.slug,
                lesson_id=paid_lesson.id,
                session=session,
                current_user=current_user,
            )
        )
    assert comp_exc.value.status_code in (402, 403)

    # Usuario sin inscripción NO puede consultar preguntas del quiz
    with pytest.raises(HTTPException) as quiz_get_exc:
        _run_async(courses_api.get_course_quiz(slug=free_course.slug, session=session, current_user=current_user))
    assert quiz_get_exc.value.status_code == 403

    # Inscribir en curso gratuito, luego intentar pasar enviando q1 duplicado [q1, q1]
    _run_async(courses_api.enroll_course(slug=free_course.slug, session=session, current_user=current_user))
    dup_payload = QuizSubmission(
        answers=[
            QuizSubmissionItem(question_id=q1.id, selected_option_index=1),
            QuizSubmissionItem(question_id=q1.id, selected_option_index=1),
        ]
    )
    with pytest.raises(HTTPException) as dup_exc:
        _run_async(
            courses_api.submit_course_quiz(
                slug=free_course.slug,
                payload=dup_payload,
                session=session,
                current_user=current_user,
            )
        )
    assert dup_exc.value.status_code == 400

    # Schema LessonCreate / LessonUpdate debe rechazar javascript: en video_url
    with pytest.raises(ValidationError):
        LessonCreate(title="XSS Test", video_url="javascript:alert(1)")


# =========================================================================
# 3. Verification Quiz Gates: quiz_available + cooldown + dedup + full bank
# =========================================================================
def test_verification_quiz_requires_quiz_available_cooldown_and_full_bank(sqlite_env):
    session, _ = sqlite_env
    tech_user = _make_user(session, role="technician")
    tech = Technician(
        user_id=tech_user.id,
        specializations=["gps_installation"],
        verification_status=VerificationStatus.incomplete.value,
        is_verified=False,
    )
    session.add(tech)
    questions = [
        QuizQuestion(
            specialization="gps_installation",
            question_text=f"Pregunta {i}",
            options=["A", "B", "C", "D"],
            correct_option_index=1,
            is_active=True,
        )
        for i in range(3)
    ]
    session.add_all(questions)
    session.commit()
    session.refresh(tech)

    single_ans = QuizSubmitRequest(
        answers=[QuizSubmitAnswer(question_id=questions[0].id, selected_option_index=1)]
    )

    # 1. Bloqueado mientras verification_status == incomplete
    with pytest.raises(HTTPException) as gate_exc:
        verification_service.submit_quiz(session, tech.id, "gps_installation", single_ans)
    assert gate_exc.value.status_code == 403

    # 2. Bloqueado durante cooldown de 3 días
    tech.verification_status = VerificationStatus.quiz_available.value
    cooldown_attempt = QuizAttempt(
        technician_id=tech.id,
        specialization="gps_installation",
        score=0,
        passed=False,
        answers=[],
        can_retry_after=datetime.utcnow() + timedelta(days=2),
    )
    session.add(tech)
    session.add(cooldown_attempt)
    session.commit()

    full_ans = QuizSubmitRequest(
        answers=[QuizSubmitAnswer(question_id=q.id, selected_option_index=1) for q in questions]
    )
    with pytest.raises(HTTPException) as cd_exc:
        verification_service.submit_quiz(session, tech.id, "gps_installation", full_ans)
    assert cd_exc.value.status_code in (403, 429)

    # 3. Expirar cooldown, intentar enviar 1 sola respuesta o duplicadas debe fallar con 400
    cooldown_attempt.can_retry_after = datetime.utcnow() - timedelta(hours=1)
    session.add(cooldown_attempt)
    session.commit()

    with pytest.raises(HTTPException) as partial_exc:
        verification_service.submit_quiz(session, tech.id, "gps_installation", single_ans)
    assert partial_exc.value.status_code == 400

    dup_ans = QuizSubmitRequest(
        answers=[
            QuizSubmitAnswer(question_id=questions[0].id, selected_option_index=1),
            QuizSubmitAnswer(question_id=questions[0].id, selected_option_index=1),
            QuizSubmitAnswer(question_id=questions[1].id, selected_option_index=1),
        ]
    )
    with pytest.raises(HTTPException) as dup_q_exc:
        verification_service.submit_quiz(session, tech.id, "gps_installation", dup_ans)
    assert dup_q_exc.value.status_code == 400


# =========================================================================
# 4. Web Push Blind SSRF & Mandatory Timeout
# =========================================================================
def test_webpush_ssrf_blocked_on_register_and_dispatch(sqlite_env, monkeypatch):
    from app.api import users as users_api
    from app.services.push_service import push_service

    session, _ = sqlite_env
    user = _make_user(session, role="client")
    cur = {"id": str(user.id), "role": "client"}

    bad_endpoints = [
        "http://169.254.169.254/opc/v2/instance/",
        "https://127.0.0.1/push",
        "https://10.0.0.173/internal",
        "ftp://fcm.googleapis.com/fcm/send/abc",
        "https://user:pass@fcm.googleapis.com/fcm/send/abc",
    ]
    for bad_ep in bad_endpoints:
        payload_str = json.dumps({"endpoint": bad_ep, "keys": {"p256dh": "k1", "auth": "a1"}})
        with pytest.raises(HTTPException) as ssrf_exc:
            _run_async(
                users_api.register_push_token(
                    token_data=PushTokenCreate(token=payload_str, platform=PlatformEnum.web_push),
                    current_user=cur,
                    session=session,
                )
            )
        assert ssrf_exc.value.status_code == 400

    # Si un registro legado o manipulado llegara a _send_single_push, debe bloquearse también en dispatch
    evil_pt = PushToken(
        user_id=user.id,
        platform=PlatformEnum.web_push,
        token=json.dumps(
            {
                "endpoint": "http://169.254.169.254/opc/v2/instance/",
                "keys": {"p256dh": "k1", "auth": "a1"},
            }
        ),
        is_active=True,
    )
    called = []
    with patch("pywebpush.webpush", side_effect=lambda **kw: called.append(kw)):
        res_evil = _run_async(push_service._send_single_push(evil_pt, "Hola", "Msg", {}))
    assert res_evil is False
    assert len(called) == 0

    # Endpoint FCM válido debe ejecutarse pasando timeout= explícito
    monkeypatch.setattr(settings, "VAPID_PRIVATE_KEY", "dummy-vapid-private-key")
    good_pt = PushToken(
        user_id=user.id,
        platform=PlatformEnum.web_push,
        token=json.dumps(
            {
                "endpoint": "https://fcm.googleapis.com/fcm/send/token-123",
                "keys": {"p256dh": "k1", "auth": "a1"},
            }
        ),
        is_active=True,
    )
    with patch("pywebpush.webpush", side_effect=lambda **kw: called.append(kw)):
        res_good = _run_async(push_service._send_single_push(good_pt, "Hola", "Msg", {}))
    assert res_good is True
    assert len(called) == 1
    assert called[0].get("timeout") is not None and called[0]["timeout"] <= 10


# =========================================================================
# 5. WebSocket Room Authorization & Location Spoof Prevention
# =========================================================================
def test_ws_room_blocks_unrelated_reaction_team_and_client_location_spoof(sqlite_env, monkeypatch):
    from app.api import ws as ws_api
    from app.api.location import _location_cache

    monkeypatch.setattr(settings, "SECRET_KEY", "dummy-test-secret-key-0123456789abcdef")
    session, engine = sqlite_env
    client = _make_user(session, role="client")
    assigned_tech = _make_user(session, role="technician")
    unrelated_react = _make_user(session, role="reaction_team")
    service = _make_service(session, client, assigned_tech, ServiceStatus.en_route)
    _location_cache.pop(str(service.id), None)

    react_tok = create_access_token(
        subject=unrelated_react.id,
        expires_delta=timedelta(minutes=5),
        extra_claims={"role": "reaction_team"},
    )
    client_tok = create_access_token(
        subject=client.id,
        expires_delta=timedelta(minutes=5),
        extra_claims={"role": "client"},
    )

    mock_ws_react = MagicMock()
    mock_ws_react.close = AsyncMock()
    mock_ws_react.send_json = AsyncMock()

    with patch("app.core.database.engine", engine), patch.object(
        ws_api.ws_manager, "connect", new=AsyncMock()
    ) as mock_connect:
        _run_async(ws_api.websocket_service_room(mock_ws_react, str(service.id), token=react_tok))
        mock_ws_react.close.assert_awaited()
        assert mock_ws_react.close.call_args.kwargs.get("code") == 4003
        mock_connect.assert_not_awaited()

    # Cliente participante conectado NO debe poder inyectar location_update
    mock_ws_client = MagicMock()
    mock_ws_client.close = AsyncMock()
    mock_ws_client.send_json = AsyncMock()
    mock_ws_client.receive_text = AsyncMock(
        side_effect=[
            json.dumps({"type": "location_update", "data": {"lat": 10.5, "lng": -75.5}}),
            WebSocketDisconnect(code=1000),
        ]
    )
    with patch("app.core.database.engine", engine), patch.object(
        ws_api.ws_manager, "connect", new=AsyncMock()
    ), patch.object(ws_api.ws_manager, "broadcast_location_update", new=AsyncMock()) as mock_bcast:
        _run_async(ws_api.websocket_service_room(mock_ws_client, str(service.id), token=client_tok))
        mock_bcast.assert_not_awaited()
        assert str(service.id) not in _location_cache


# =========================================================================
# 6. Uploads IDOR & Reject Corrupt/Raw Bytes Fallback
# =========================================================================
def test_uploads_service_photo_idor_and_invalid_image_rejected(sqlite_env):
    from app.api import uploads as uploads_api

    session, _ = sqlite_env
    client_owner = _make_user(session, role="client")
    unrelated = _make_user(session, role="client")
    service = _make_service(session, client_owner)

    # optimize_image nunca debe devolver HTML crudo sin decodificar
    with pytest.raises(HTTPException) as opt_exc:
        uploads_api.optimize_image(b"<html><script>alert(1)</script></html>", ".jpg")
    assert opt_exc.value.status_code == 400

    jpeg_bytes = _make_valid_jpeg_bytes()
    fake_file = UploadFile(
        file=io.BytesIO(jpeg_bytes),
        filename="evidencia.jpg",
        headers=Headers({"content-type": "image/jpeg"}),
    )

    with pytest.raises(HTTPException) as up_exc:
        _run_async(
            uploads_api.upload_service_photo(
                file=fake_file,
                service_id=str(service.id),
                image_type="before",
                current_user={"id": str(unrelated.id), "role": "client"},
                session=session,
            )
        )
    assert up_exc.value.status_code == 403

    with pytest.raises(HTTPException) as get_exc:
        _run_async(
            uploads_api.get_service_photos(
                service_id=str(service.id),
                current_user={"id": str(unrelated.id), "role": "client"},
                session=session,
            )
        )
    assert get_exc.value.status_code == 403


# =========================================================================
# 7. Verification KYC Private Storage + Derived MIME + Authenticated Download
# =========================================================================
def test_verification_kyc_stored_private_and_mime_derived(sqlite_env, tmp_path):
    from app.api import verification as verification_api

    session, _ = sqlite_env
    tech_user = _make_user(session, role="technician")
    other_tech_user = _make_user(session, role="technician")
    admin_user = _make_user(session, role="admin")
    tech = Technician(
        user_id=tech_user.id,
        specializations=["gps_installation"],
        verification_status=VerificationStatus.incomplete.value,
    )
    session.add(tech)
    session.commit()
    session.refresh(tech)

    jpeg_bytes = _make_valid_jpeg_bytes()
    forged_upload = UploadFile(
        file=io.BytesIO(jpeg_bytes),
        filename="cedula_front.jpg",
        headers=Headers({"content-type": "text/html"}),
    )
    forged_upload.read = AsyncMock(return_value=jpeg_bytes)  # type: ignore[method-assign]

    captured_calls = []
    private_dir = tmp_path / "_private" / "documents"
    private_dir.mkdir(parents=True, exist_ok=True)

    async def _fake_upload(**kwargs):
        captured_calls.append(kwargs)
        fpath = private_dir / kwargs["filename"]
        fpath.write_bytes(kwargs["file_bytes"])
        return f"/uploads/{kwargs['folder']}/{kwargs['filename']}"

    with patch.object(verification_api.storage, "upload", side_effect=_fake_upload):
        doc_resp = _run_async(
            verification_api.upload_document(
                file=forged_upload,
                document_type="id_front",
                tech=tech,
                session=session,
            )
        )

    assert len(captured_calls) == 1
    assert captured_calls[0]["folder"] == "_private/documents"
    assert captured_calls[0]["content_type"] == "image/jpeg"
    assert "/_private/documents/" in doc_resp.document_url

    # Endpoint autenticado de descarga debe existir y bloquear a terceros
    assert hasattr(verification_api, "download_document_file")
    with patch.object(verification_api.storage, "BASE_DIR", str(tmp_path), create=True):
        with pytest.raises(HTTPException) as idor_exc:
            verification_api.download_document_file(
                document_id=doc_resp.id,
                current_user={"id": str(other_tech_user.id), "role": "technician"},
                session=session,
            )
        assert idor_exc.value.status_code == 403

        admin_file_resp = verification_api.download_document_file(
            document_id=doc_resp.id,
            current_user={"id": str(admin_user.id), "role": "admin"},
            session=session,
        )
        assert admin_file_resp.headers.get("x-content-type-options") == "nosniff"
        assert "no-store" in (admin_file_resp.headers.get("cache-control") or "")


# =========================================================================
# 8. Maps Auth Guard & /maps/health Without External Billing Call
# =========================================================================
def test_maps_endpoints_require_auth_and_health_no_live_geocode(monkeypatch):
    from app.api import maps as maps_api
    from app.services.maps_service import maps_service

    protected_handlers = [
        maps_api.geocode_address,
        maps_api.reverse_geocode,
        maps_api.calculate_distance,
        maps_api.autocomplete_address,
        maps_api.validate_address,
    ]
    for fn in protected_handlers:
        sig = inspect.signature(fn)
        assert "current_user" in sig.parameters, f"{fn.__name__} debe requerir current_user"

    monkeypatch.setattr(maps_service, "gmaps", True)
    monkeypatch.setattr(
        maps_service,
        "geocode_address",
        AsyncMock(side_effect=AssertionError("/maps/health no debe consumir geocode en vivo")),
    )
    res = _run_async(maps_api.maps_health())
    assert res.status == "healthy"
    assert res.api_key_set is True


# =========================================================================
# 9. main.py Production Guards, /health Sanitization & SlowAPIMiddleware
# =========================================================================
def test_main_prod_hides_openapi_example_and_sanitizes_health_and_mounts_slowapi():
    from app import main as main_mod
    from app.core import rate_limit

    main_src = (ROOT_DIR / "backend/app/main.py").read_text(encoding="utf-8")
    assert "SlowAPIMiddleware" in main_src
    assert any(
        getattr(mw.cls, "__name__", "") == "SlowAPIMiddleware"
        for mw in main_mod.app.user_middleware
    )
    assert 'openapi_url = "/openapi.json" if settings.ENVIRONMENT != "production" else None' in main_src
    assert 'if settings.ENVIRONMENT != "production":' in main_src
    assert re.search(r"if settings\.ENVIRONMENT != \"production\":\s+app\.include_router\(example\.router\)", main_src)

    # /health no debe exponer str(e) interno de conexión PostgreSQL
    fake_engine = MagicMock()
    fake_engine.connect.side_effect = RuntimeError("FATAL: password authentication failed at 10.0.0.5:5432")
    with patch("app.core.database.engine", fake_engine):
        health_res = _run_async(main_mod.health())
    assert health_res["status"] == "degraded"
    assert "10.0.0.5" not in str(health_res["database"])
    assert "password" not in str(health_res["database"]).lower()

    # Trusted proxy IP extraction: confía en X-Real-IP solo desde IP privada/loopback
    req_from_nginx = StarletteRequest(
        {
            "type": "http",
            "method": "GET",
            "path": "/",
            "headers": [(b"x-real-ip", b"198.51.100.42")],
            "client": ("172.18.0.5", 45678),
        }
    )
    assert rate_limit.get_trusted_client_ip(req_from_nginx) == "198.51.100.42"

    req_from_public = StarletteRequest(
        {
            "type": "http",
            "method": "GET",
            "path": "/",
            "headers": [(b"x-real-ip", b"198.51.100.99")],
            "client": ("203.0.113.10", 45678),
        }
    )
    assert rate_limit.get_trusted_client_ip(req_from_public) == "203.0.113.10"


# =========================================================================
# 10. Frontend / Mobile / Infra / CI Hardening Invariants
# =========================================================================
def test_static_security_invariants_frontend_mobile_infra_ci():
    admin_layout = (ROOT_DIR / "frontend/src/app/admin/layout.tsx").read_text(encoding="utf-8")
    assert "ProtectedRoute" in admin_layout
    assert 'allowedRoles={["admin"]}' in admin_layout or "allowedRoles={['admin']}" in admin_layout

    taller_dash = (ROOT_DIR / "frontend/src/app/taller/dashboard/page.tsx").read_text(encoding="utf-8")
    assert 'allowedRoles={["company_admin", "admin"]}' in taller_dash

    auth_ctx = (ROOT_DIR / "frontend/src/lib/auth-context.tsx").read_text(encoding="utf-8")
    assert "!user?.role || !allowedRoles.includes(user.role)" in auth_ctx

    lesson_web = (ROOT_DIR / "frontend/src/app/escuela/[slug]/leccion/[lessonSlug]/page.tsx").read_text(encoding="utf-8")
    assert 'parsed.protocol !== "https:"' in lesson_web or 'parsed.protocol === "https:"' in lesson_web
    assert "sandbox=" in lesson_web

    admin_verif = (ROOT_DIR / "frontend/src/app/admin/verificaciones/page.tsx").read_text(encoding="utf-8")
    assert "/_private/" in admin_verif
    assert "/verification/documents/" in admin_verif

    mobile_ws = (ROOT_DIR / "mobile/lib/websocket.ts").read_text(encoding="utf-8")
    assert 'console.log("[WS] Connecting to:", wsUrl)' not in mobile_ws

    safe_url_file = ROOT_DIR / "mobile/lib/safe-url.ts"
    assert safe_url_file.exists()
    safe_url_txt = safe_url_file.read_text(encoding="utf-8")
    assert "https:" in safe_url_txt
    for mob_rel in (
        "mobile/app/(client)/service/[id].tsx",
        "mobile/app/(tech)/service/[id].tsx",
        "mobile/app/(tech)/jobs.tsx",
        "mobile/app/(tech)/escuela/[slug]/leccion/[lessonSlug].tsx",
    ):
        mob_txt = (ROOT_DIR / mob_rel).read_text(encoding="utf-8")
        assert "safeOpenHttps" in mob_txt, f"Falta safeOpenHttps en {mob_rel}"

    dockerfile = (ROOT_DIR / "backend/Dockerfile").read_text(encoding="utf-8")
    assert "USER appuser" in dockerfile
    assert "--access-logfile" not in dockerfile

    deploy_perla = (ROOT_DIR / "TRACCAR/deploy-perla.sh").read_text(encoding="utf-8")
    assert "StrictHostKeyChecking=no" not in deploy_perla
    assert "tec360-traccar-webhook-secret" not in deploy_perla
    assert "WITH PASSWORD '$DB_PWD'" not in deploy_perla

    nginx_conf = (ROOT_DIR / "nginx/nginx.conf").read_text(encoding="utf-8")
    assert "default_server;" in nginx_conf
    assert "return 444;" in nginx_conf
    assert "https://$host$request_uri" not in nginx_conf
    assert "location /api/ {" in nginx_conf
    assert "location ^~ /api/ {" not in nginx_conf
    assert "location ~ ^/api/(organizations/public-list|courses)$" in nginx_conf

    for wf_rel in (
        ".github/workflows/db-admin.yml",
        ".github/workflows/deploy.yml",
        ".github/workflows/deploy-mobile.yml",
    ):
        wf_txt = (ROOT_DIR / wf_rel).read_text(encoding="utf-8")
        # Toda referencia a github.event.inputs o github.ref_name debe quedar en if: o mapeada a env YAML
        for line in wf_txt.splitlines():
            if "github.event.inputs" in line or "github.ref_name" in line:
                assert re.match(r"^(?:if|[A-Z0-9_]+):\s", line.strip()), (
                    f"Posible shell injection en {wf_rel}: {line}"
                )

    deploy_mob = (ROOT_DIR / ".github/workflows/deploy-mobile.yml").read_text(encoding="utf-8")
    assert "sha256sum" in deploy_mob

    env_example = (ROOT_DIR / ".env.production.example").read_text(encoding="utf-8")
    assert "sk_live__0HOO0H8lm5KvFaWGwRmrGwZomp0Telg" not in env_example
