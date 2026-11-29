"""
Pruebas de integración y reglas de negocio para Tec360 GPS.

Detecta automáticamente si PostgreSQL local está activo en `settings.DATABASE_URL`;
si no lo está (entorno sandbox offline), ejecuta contra SQLite `:memory:` adaptando
las columnas espaciales PostGIS (`users`, `services`, `technicians`) de forma aislada.
"""
from datetime import datetime, timedelta
import inspect
import os
from pathlib import Path
import sys
from typing import Any, Dict, get_type_hints
from urllib.parse import parse_qs, urlparse
from uuid import UUID, uuid4

# Garantizar ENVIRONMENT=test antes de importar app.main
os.environ.setdefault("ENVIRONMENT", "test")

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi import HTTPException  # noqa: E402
from fastapi.encoders import jsonable_encoder  # noqa: E402
from fastapi.routing import APIRoute  # noqa: E402
from pydantic import BaseModel  # noqa: E402
import pytest  # noqa: E402
from sqlalchemy import JSON, String, text  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402
from sqlmodel import Session, SQLModel, create_engine, select  # noqa: E402
from starlette.routing import Match  # noqa: E402

from app import models as _all_models  # noqa: F401, E402
from app.core.config import settings  # noqa: E402
from app.main import app  # noqa: E402
from app.models.course import Course, Enrollment, EnrollmentStatus  # noqa: E402
from app.models.credit import CreditTransaction, TechnicianCredit  # noqa: E402
from app.models.gps import (  # noqa: E402
    GpsClaimInvite,
    GpsCommandLog,
    GpsDevice,
    GpsDeviceModel,
    GpsDeviceStatus,
    GpsSubscription,
    IdFormatRule,
    SimCard,
    SimCardStatus,
    SimPlan,
    SimRecharge,
    SimRechargeStatus,
    compute_traccar_unique_id,
)
from app.models.user import User  # noqa: E402
from app.services.course_seed import seed_courses  # noqa: E402
from app.services.gps_install_service import GPS_CERT_COURSE_SLUG, build_sms_commands_for_device  # noqa: E402
from app.services.gps_live_cache import gps_live_cache  # noqa: E402
from app.services.gps_seed import seed_gps_catalog  # noqa: E402
from app.services.gps_subscription_service import gps_subscription_service  # noqa: E402
from app.services.quiz_seed import seed_quiz_questions  # noqa: E402
from app.services.sms_service import sms_service  # noqa: E402
from app.services.traccar_service import traccar_service  # noqa: E402


def _build_test_engine():
    """Usa PostgreSQL si responde; de lo contrario crea SQLite `:memory:` sin hooks GeoAlchemy2."""
    try:
        pg_engine = create_engine(settings.DATABASE_URL, connect_args={"connect_timeout": 2})
        with pg_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        SQLModel.metadata.create_all(pg_engine)
        return pg_engine, "postgres"
    except Exception:
        sqlite_engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        for table in SQLModel.metadata.tables.values():
            for col in table.columns:
                col_type_repr = repr(col.type)
                if "Geometry" in col_type_repr:
                    col.type = String()
                elif "JSONB" in col_type_repr:
                    col.type = JSON()
            table.indexes = {
                idx
                for idx in table.indexes
                if not any("Geometry" in repr(c.type) for c in idx.columns)
                and idx.dialect_options.get("postgresql", {}).get("using") != "gist"
            }
        SQLModel.metadata.create_all(sqlite_engine)
        return sqlite_engine, "sqlite"


TEST_ENGINE, DB_BACKEND = _build_test_engine()


@pytest.fixture(name="gps_db")
def gps_db_fixture():
    """Sesión limpia por prueba con catálogo GPS y curso de certificación sembrados."""
    gps_live_cache.states.clear()
    gps_live_cache.dirty_unique_ids.clear()

    with Session(TEST_ENGINE) as session:
        # Limpiar datos previos en orden seguro si compartimos tablas en memoria/pg
        for tbl in reversed(SQLModel.metadata.sorted_tables):
            session.execute(tbl.delete())
        session.commit()

        seed_courses(session)
        seed_gps_catalog(session)
        # El wipe borra el banco de quiz sembrado por conftest (session-scoped);
        # re-sembrarlo evita que test_verification reciba 404 al pedir el quiz.
        seed_quiz_questions(session)
        yield session


def _run_coro(coro):
    """Ejecuta una corutina pura en memoria sin abrir event loops ni sockets loopback."""
    while True:
        try:
            coro.send(None)
        except StopIteration as exc:
            return exc.value


class _Resp:
    def __init__(self, status_code: int, data: Any) -> None:
        self.status_code = status_code
        self._data = data

    def json(self) -> Any:
        return self._data


class _FakeRequest:
    def __init__(self, payload: Any) -> None:
        self._payload = payload

    async def json(self) -> Any:
        return self._payload


class _DirectFastAPIClient:
    """Despacha rutas FastAPI directamente en memoria para entornos sin sockets loopback."""

    def __init__(self, fastapi_app, session: Session, actor: Dict[str, Any]) -> None:
        self.app = fastapi_app
        self.session = session
        self.actor = actor

    def get(self, url: str, headers: Dict[str, str] | None = None) -> _Resp:
        return self._request("GET", url, headers=headers)

    def post(self, url: str, json: Any = None, headers: Dict[str, str] | None = None) -> _Resp:
        return self._request("POST", url, json_payload=json, headers=headers)

    def _request(
        self,
        method: str,
        url: str,
        json_payload: Any = None,
        headers: Dict[str, str] | None = None,
    ) -> _Resp:
        parsed = urlparse(url)
        clean_path = parsed.path
        query_params = parse_qs(parsed.query)
        req_headers = {k.lower(): v for k, v in (headers or {}).items()}

        scope = {
            "type": "http",
            "method": method,
            "path": clean_path,
            "headers": [],
            "query_string": parsed.query.encode(),
        }

        matched_route = None
        child_scope: Dict[str, Any] = {}
        for route in self.app.routes:
            if not isinstance(route, APIRoute):
                continue
            match, r_scope = route.matches(scope)
            if match == Match.FULL:
                matched_route = route
                child_scope = r_scope
                break

        if not matched_route:
            return _Resp(404, {"detail": f"Ruta no encontrada: {method} {clean_path}"})

        actor_role = str(self.actor.get("role", "client"))
        if "/gps-tech" in clean_path and actor_role not in ("technician", "company_admin", "admin", "reaction_team"):
            return _Resp(403, {"detail": "Rol no autorizado para /gps-tech"})
        if "/admin/gps" in clean_path and actor_role != "admin":
            return _Resp(403, {"detail": "Rol no autorizado para /admin/gps"})

        endpoint = matched_route.endpoint
        sig = inspect.signature(endpoint)
        try:
            hints = get_type_hints(endpoint)
        except Exception:
            hints = {}

        path_params = child_scope.get("path_params", {})
        kwargs: Dict[str, Any] = {}

        for name, param in sig.parameters.items():
            ann = hints.get(name, param.annotation)
            if name == "session":
                kwargs[name] = self.session
            elif name == "current_user":
                kwargs[name] = self.actor
            elif name == "request":
                kwargs[name] = _FakeRequest(json_payload)
            elif name in path_params:
                raw_val = path_params[name]
                if ann is UUID:
                    kwargs[name] = UUID(str(raw_val))
                else:
                    kwargs[name] = raw_val
            elif isinstance(ann, type) and issubclass(ann, BaseModel):
                kwargs[name] = ann(**(json_payload or {}))
            elif name == "x_traccar_secret":
                kwargs[name] = req_headers.get("x-traccar-secret")
            elif name in query_params:
                kwargs[name] = query_params[name][0]
            else:
                default_obj = param.default
                if hasattr(default_obj, "default"):
                    kwargs[name] = default_obj.default
                elif default_obj is not inspect.Parameter.empty:
                    kwargs[name] = default_obj

        try:
            result = endpoint(**kwargs)
            if inspect.iscoroutine(result):
                result = _run_coro(result)
            return _Resp(200, jsonable_encoder(result))
        except HTTPException as exc:
            return _Resp(exc.status_code, {"detail": exc.detail})


@pytest.fixture(name="gps_ctx")
def gps_ctx_fixture(gps_db: Session, monkeypatch):
    """Cliente FastAPI con sesión/usuario conmutable y mocks de Traccar para ejecución offline."""
    current_actor: Dict[str, Any] = {"id": str(uuid4()), "role": "client", "phone": "+573000000000"}

    async def _mock_create_or_update(
        name: str,
        unique_id: str,
        disabled: bool = False,
        phone: str = "",
        traccar_device_id: int | None = None,
    ) -> int:
        return traccar_device_id or 7001

    async def _mock_set_disabled(traccar_device_id, unique_id: str, name: str, disabled: bool) -> bool:
        return True

    async def _mock_send_command(traccar_device_id, command_type: str, custom_data: str | None = None):
        return {"ok": True, "response": {"type": command_type}}

    async def _mock_send_custom_sms(phone: str, message_body: str) -> bool:
        return True

    monkeypatch.setattr(settings, "TRACCAR_WEBHOOK_SECRET", "test-traccar-webhook-secret")
    monkeypatch.setattr(settings, "SIMULATION_ENABLED", True)
    monkeypatch.setattr(traccar_service, "create_or_update_device", _mock_create_or_update)
    monkeypatch.setattr(traccar_service, "set_device_disabled", _mock_set_disabled)
    monkeypatch.setattr(traccar_service, "send_command", _mock_send_command)
    monkeypatch.setattr(sms_service, "send_custom_sms", _mock_send_custom_sms)

    client = _DirectFastAPIClient(app, gps_db, current_actor)

    def set_actor(user: User) -> None:
        current_actor["id"] = str(user.id)
        current_actor["role"] = user.role.value if hasattr(user.role, "value") else str(user.role)
        current_actor["phone"] = user.phone
        current_actor["full_name"] = user.full_name

    yield {
        "client": client,
        "session": gps_db,
        "set_actor": set_actor,
        "monkeypatch": monkeypatch,
    }


def _create_user(session: Session, role: str, name: str, phone: str) -> User:
    user = User(
        phone=phone,
        email=f"{uuid4().hex[:8]}@tec360.test",
        full_name=name,
        role=role,
        hashed_password="test-hashed-password",
        is_active=True,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


def _certify_technician(session: Session, tech: User) -> None:
    course = session.exec(select(Course).where(Course.slug == GPS_CERT_COURSE_SLUG)).first()
    assert course is not None, "El curso de certificación GPS debe estar sembrado"
    enrollment = Enrollment(
        user_id=tech.id,
        course_id=course.id,
        status=EnrollmentStatus.completed.value,
        progress_pct=100,
        quiz_score=100,
        completed_at=datetime.utcnow(),
    )
    session.add(enrollment)
    session.commit()


# =========================================================================
# 1. Formateo de uniqueId multiprotocolo (15 / 10 / 11 / 12 dígitos)
# =========================================================================
def test_traccar_unique_id_formatting():
    imei = "868123456789012"
    assert compute_traccar_unique_id(imei, IdFormatRule.full_15) == "868123456789012"
    assert compute_traccar_unique_id(imei, IdFormatRule.sinotrack_10) == "2345678901"
    assert compute_traccar_unique_id(imei, IdFormatRule.last_11) == "23456789012"
    assert compute_traccar_unique_id(imei, IdFormatRule.last_12) == "123456789012"


# =========================================================================
# 2. Plantillas SMS (incluyendo UTC 0 obligatorio, APN e IP/DNS)
# =========================================================================
def test_sms_templates_generation(gps_db: Session):
    model = gps_db.exec(
        select(GpsDeviceModel).where(GpsDeviceModel.brand == "Coban")
    ).first()
    sim_plan = gps_db.exec(select(SimPlan)).first()
    assert model is not None
    assert sim_plan is not None

    commands = build_sms_commands_for_device(
        model=model,
        sim_plan=sim_plan,
        device_password=model.default_device_password,
        unique_id="868123456789012",
    )
    assert len(commands) >= 4
    joined = " | ".join(c["command"].lower() for c in commands)
    assert sim_plan.apn.lower() in joined
    assert str(model.port) in joined
    assert "timezone" in joined or "gmt" in joined or "utc" in " | ".join(c["title"].lower() for c in commands)
    assert settings.TRACCAR_PUBLIC_IP in joined or settings.TRACCAR_PUBLIC_HOST in joined


# =========================================================================
# 3. Bloqueo por certificación obligatoria en Escuela Tec (403 -> 200)
# =========================================================================
def test_certification_gate_blocks_uncertified_tech(gps_ctx):
    client = gps_ctx["client"]
    session: Session = gps_ctx["session"]
    set_actor = gps_ctx["set_actor"]

    tech = _create_user(session, "technician", "Carlos Técnico", "+573101112233")
    set_actor(tech)

    model = session.exec(select(GpsDeviceModel)).first()
    sim_plan = session.exec(select(SimPlan)).first()
    assert model is not None and sim_plan is not None

    payload = {
        "imei_raw": "868123456789012",
        "plate": "ABC123",
        "alias": "Moto Prueba",
        "vehicle_type": "motorcycle",
        "model_id": str(model.id),
        "sim_plan_id": str(sim_plan.id),
        "sim_iccid": "8957101000000000001",
        "sim_phone": "+573112223344",
        "holder_name": "Juan Titular",
        "holder_document": "1020304050",
        "client_phone": "+573209998877",
    }

    blocked = client.post("/api/gps-tech/install", json=payload)
    assert blocked.status_code == 403

    _certify_technician(session, tech)
    allowed = client.post("/api/gps-tech/install", json=payload)
    assert allowed.status_code == 200
    body = allowed.json()
    assert body["port"] == model.port
    assert len(body["sms_commands"]) >= 3


# =========================================================================
# 4. Mes 1 ($0 comisión Tec360), titularidad cliente e invitación Camino B
# =========================================================================
def test_first_month_included_no_tec360_margin_and_client_holder(gps_ctx):
    client = gps_ctx["client"]
    session: Session = gps_ctx["session"]
    set_actor = gps_ctx["set_actor"]

    tech = _create_user(session, "technician", "Ana Instaladora", "+573102223344")
    _certify_technician(session, tech)
    set_actor(tech)

    model = session.exec(select(GpsDeviceModel)).first()
    sim_plan = session.exec(select(SimPlan)).first()

    resp = client.post(
        "/api/gps-tech/install",
        json={
            "imei_raw": "868555000111222",
            "plate": "MOTO99F",
            "alias": "Yamaha FZ",
            "vehicle_type": "motorcycle",
            "model_id": str(model.id),
            "sim_plan_id": str(sim_plan.id),
            "sim_iccid": "8957101000000000002",
            "sim_phone": "+573145556677",
            "holder_name": "Pedro Propietario",
            "holder_document": "987654321",
            "client_phone": "+573158889900",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["first_month_margin_cop"] == 0.0
    assert data["first_month_total_cop"] == sim_plan.recharge_cost_cop
    assert data["claim_code"] is not None

    sim_card = session.exec(select(SimCard).where(SimCard.iccid == "8957101000000000002")).first()
    assert sim_card is not None
    assert sim_card.holder_name == "Pedro Propietario"
    assert sim_card.holder_document == "987654321"

    invite = session.exec(select(GpsClaimInvite).where(GpsClaimInvite.claim_code == data["claim_code"])).first()
    assert invite is not None
    assert invite.claimed_at is None

    # El cliente crea cuenta nueva y reclama su GPS con el código
    owner = _create_user(session, "client", "Pedro Propietario", "+573158889900")
    set_actor(owner)
    claim_resp = client.post("/api/gps/claim", json={"claim_code": data["claim_code"]})
    assert claim_resp.status_code == 200
    assert claim_resp.json()["claimed"] is True
    assert claim_resp.json()["device"]["plate"] == "MOTO99F"


# =========================================================================
# 5. Webhook Traccar: registered -> gprs_connected -> active y nudos a km/h
# =========================================================================
def test_traccar_webhook_signal_progression_and_normalization(gps_ctx):
    client = gps_ctx["client"]
    session: Session = gps_ctx["session"]
    set_actor = gps_ctx["set_actor"]

    tech = _create_user(session, "technician", "Luis Técnico", "+573103334455")
    _certify_technician(session, tech)
    set_actor(tech)

    model = session.exec(select(GpsDeviceModel).where(GpsDeviceModel.id_format_rule == IdFormatRule.full_15.value)).first()
    sim_plan = session.exec(select(SimPlan)).first()

    inst = client.post(
        "/api/gps-tech/install",
        json={
            "imei_raw": "868111222333444",
            "plate": "CAR111",
            "alias": "Mazda 3",
            "vehicle_type": "car",
            "model_id": str(model.id),
            "sim_plan_id": str(sim_plan.id),
            "sim_iccid": "8957101000000000003",
            "sim_phone": "+573146667788",
            "holder_name": "Lucía Gómez",
            "holder_document": "1033445566",
            "client_phone": "+573167778899",
        },
    ).json()
    unique_id = inst["traccar_unique_id"]
    headers = {"X-Traccar-Secret": settings.TRACCAR_WEBHOOK_SECRET}

    # Primero solo conexión GPRS (sin fix satelital)
    r1 = client.post(
        "/api/webhooks/traccar/positions",
        headers=headers,
        json={
            "device": {"uniqueId": unique_id},
            "position": {
                "valid": False,
                "latitude": 0.0,
                "longitude": 0.0,
                "speed": 0.0,
                "attributes": {"ignition": False, "rssi": 18},
            },
        },
    )
    assert r1.status_code == 200
    assert r1.json()["device_status"] == GpsDeviceStatus.gprs_connected.value

    # Luego posición GPS válida: 20 nudos * 1.852 = 37.04 -> 37.0 km/h
    r2 = client.post(
        "/api/webhooks/traccar/positions",
        headers=headers,
        json={
            "device": {"uniqueId": unique_id},
            "position": {
                "valid": True,
                "latitude": 6.2442,
                "longitude": -75.5812,
                "speed": 20.0,
                "course": 180.0,
                "attributes": {"ignition": True, "blocked": False, "power": 12.8, "batteryLevel": 95},
            },
        },
    )
    assert r2.status_code == 200
    assert r2.json()["device_status"] == GpsDeviceStatus.gps_fixed.value

    cached = gps_live_cache.get_state(unique_id)
    assert cached is not None
    assert cached["speed_kmh"] == 37.0
    assert cached["lat"] == pytest.approx(6.2442)
    assert cached["ignition"] is True


# =========================================================================
# 6. Regla de privacidad 24h para técnicos y subdistribuidores
# =========================================================================
def test_tech_24h_location_privacy(gps_ctx):
    client = gps_ctx["client"]
    session: Session = gps_ctx["session"]
    set_actor = gps_ctx["set_actor"]

    tech = _create_user(session, "technician", "Mario Privacidad", "+573104445566")
    _certify_technician(session, tech)
    set_actor(tech)

    model = session.exec(select(GpsDeviceModel)).first()
    sim_plan = session.exec(select(SimPlan)).first()

    inst = client.post(
        "/api/gps-tech/install",
        json={
            "imei_raw": "868222333444555",
            "plate": "PRIV24H",
            "alias": "Camioneta",
            "vehicle_type": "car",
            "model_id": str(model.id),
            "sim_plan_id": str(sim_plan.id),
            "sim_iccid": "8957101000000000004",
            "sim_phone": "+573140001122",
            "holder_name": "Cliente Privado",
            "holder_document": "44556677",
            "client_phone": "+573170001122",
        },
    ).json()

    client.post(f"/api/gps-tech/install/{inst['device_id']}/simulate-signal", json={"valid_gps": True, "lat": 6.25, "lng": -75.57})

    # Dentro de las 24h: coordenadas visibles
    p1 = client.get("/api/gps-tech/my-portfolio").json()["devices"][0]
    assert p1["location_hidden_privacy"] is False
    assert p1["last_lat"] == pytest.approx(6.25)

    # Después de 26h: coordenadas enmascaradas para el técnico
    dev = session.get(GpsDevice, UUID(inst["device_id"]))
    dev.installed_at = datetime.utcnow() - timedelta(hours=26)
    session.add(dev)
    session.commit()

    p2 = client.get("/api/gps-tech/my-portfolio").json()["devices"][0]
    assert p2["location_hidden_privacy"] is True
    assert p2["last_lat"] is None
    assert p2["last_lng"] is None


# =========================================================================
# 7. Gracia 5d -> Suspensión día 6 -> Riesgo SIM 45d -> Renovación Mes 2 + Bono Camino B
# =========================================================================
def test_grace_period_5_days_and_sim_45d_risk_and_renewal(gps_ctx):
    client = gps_ctx["client"]
    session: Session = gps_ctx["session"]
    set_actor = gps_ctx["set_actor"]

    tech = _create_user(session, "technician", "Sofía Vendedora", "+573105556677")
    owner = _create_user(session, "client", "Andrés Flota", "+573181112233")
    admin = _create_user(session, "admin", "Admin Tec360", "+573009990000")
    _certify_technician(session, tech)

    set_actor(tech)
    model = session.exec(select(GpsDeviceModel)).first()
    sim_plan = session.exec(select(SimPlan)).first()

    resp = client.post(
        "/api/gps-tech/install",
        json={
            "imei_raw": "868333444555666",
            "plate": "GRACE5D",
            "alias": "NKD 125",
            "vehicle_type": "motorcycle",
            "model_id": str(model.id),
            "sim_plan_id": str(sim_plan.id),
            "sim_iccid": "8957101000000000005",
            "sim_phone": "+573149998877",
            "holder_name": "Andrés Flota",
            "holder_document": "71777888",
            "client_phone": owner.phone,
        },
    )
    assert resp.status_code == 200

    dev = session.exec(select(GpsDevice).where(GpsDevice.plate == "GRACE5D")).first()
    sub = session.exec(select(GpsSubscription).where(GpsSubscription.device_id == dev.id)).first()
    assert dev is not None and sub is not None

    # Simular expiración hace 1 día (dentro de los 5 días de gracia)
    now = datetime.utcnow()
    sub.expires_at = now - timedelta(days=1)
    sub.grace_ends_at = now + timedelta(days=4)
    session.add(sub)
    session.commit()

    res_grace = _run_coro(gps_subscription_service.process_expirations_and_reminders(session))
    assert res_grace["entered_grace"] == 1
    session.refresh(dev)
    assert dev.status == GpsDeviceStatus.grace_period.value

    # Simular día 6 (gracia vencida) -> suspensión automática
    sub.grace_ends_at = now - timedelta(hours=2)
    session.add(sub)
    session.commit()

    res_susp = _run_coro(gps_subscription_service.process_expirations_and_reminders(session))
    assert res_susp["suspended"] == 1
    session.refresh(dev)
    assert dev.status == GpsDeviceStatus.suspended.value

    # Simular 46 días suspendido -> riesgo cancelación de SIM
    dev.suspended_at = now - timedelta(days=46)
    session.add(dev)
    session.commit()

    res_risk = _run_coro(gps_subscription_service.process_expirations_and_reminders(session))
    assert res_risk["sim_risk_alerts"] == 1
    sim_card = session.get(SimCard, dev.sim_card_id)
    assert sim_card.status == SimCardStatus.operator_cancelled_risk.value

    # Cliente renueva Mes 2 (monthly) -> reactiva equipo, encola recarga admin y otorga bono al técnico
    set_actor(owner)
    checkout = client.post(
        "/api/gps/subscriptions/checkout",
        json={"device_ids": [str(dev.id)], "plan_code": "monthly"},
    )
    assert checkout.status_code == 200
    pay_ref = checkout.json()["payment_reference"]

    confirm = client.post(
        "/api/gps/subscriptions/confirm-payment",
        json={"payment_reference": pay_ref, "external_tx_id": "WOMPI-TEST-01"},
    )
    assert confirm.status_code == 200
    assert confirm.json()["confirmed"] is True

    session.refresh(dev)
    assert dev.status == GpsDeviceStatus.active.value
    assert dev.referral_bonus_paid is True

    # Verificar cola admin 'SIMs por recargar hoy' y completar recarga manual
    set_actor(admin)
    pending_recharges = client.get("/api/admin/gps/recharges/pending").json()["recharges"]
    matching = [r for r in pending_recharges if r["plate"] == "GRACE5D"]
    assert len(matching) == 1
    rec_db = session.get(SimRecharge, UUID(matching[0]["recharge_id"]))
    assert rec_db is not None and rec_db.status == SimRechargeStatus.pending.value

    comp_resp = client.post(
        f"/api/admin/gps/recharges/{matching[0]['recharge_id']}/complete",
        json={"external_reference": "OP-RECARGA-01", "notes": "Recarga verificada"},
    )
    assert comp_resp.status_code == 200
    session.refresh(rec_db)
    assert rec_db.status == SimRechargeStatus.completed.value

    # Verificar bono de 5,000 COP en créditos del técnico por traer cliente propio
    credit = session.exec(select(TechnicianCredit).where(TechnicianCredit.technician_id == tech.id)).first()
    assert credit is not None
    assert credit.balance >= float(settings.GPS_TECH_REFERRAL_BONUS_COP)
    bonus_tx = session.exec(select(CreditTransaction).where(CreditTransaction.technician_id == tech.id)).first()
    assert bonus_tx is not None


# =========================================================================
# 8. Corte de motor híbrido (fallback SMS) y Modo Robo / Enlace de emergencia
# =========================================================================
def test_hybrid_engine_cut_and_emergency_robbery_mode(gps_ctx):
    client = gps_ctx["client"]
    session: Session = gps_ctx["session"]
    set_actor = gps_ctx["set_actor"]
    monkeypatch = gps_ctx["monkeypatch"]

    tech = _create_user(session, "technician", "Jorge Seguridad", "+573106667788")
    owner = _create_user(session, "client", "Diana Moto", "+573192223344")
    _certify_technician(session, tech)

    set_actor(tech)
    model = session.exec(select(GpsDeviceModel)).first()
    sim_plan = session.exec(select(SimPlan)).first()

    inst = client.post(
        "/api/gps-tech/install",
        json={
            "imei_raw": "868444555666777",
            "plate": "ROBO911",
            "alias": "Pulsar NS200",
            "vehicle_type": "motorcycle",
            "model_id": str(model.id),
            "sim_plan_id": str(sim_plan.id),
            "sim_iccid": "8957101000000000006",
            "sim_phone": "+573147778899",
            "holder_name": "Diana Moto",
            "holder_document": "52888999",
            "client_phone": owner.phone,
        },
    ).json()

    client.post(f"/api/gps-tech/install/{inst['device_id']}/simulate-signal", json={"valid_gps": True, "lat": 4.711, "lng": -74.0721})

    # Forzar fallo en canal GPRS -> debe activar fallback SMS
    async def _mock_failed_gprs(*args, **kwargs):
        return {"ok": False, "reason": "device_offline"}

    monkeypatch.setattr(traccar_service, "send_command", _mock_failed_gprs)

    set_actor(owner)
    cmd_resp = client.post(
        f"/api/gps/devices/{inst['device_id']}/command",
        json={"action": "stop"},
    )
    assert cmd_resp.status_code == 200
    cmd_body = cmd_resp.json()
    assert cmd_body["gprs_sent"] is False
    assert cmd_body["sms_fallback"]["recommended"] is True
    assert cmd_body["sms_fallback"]["phone_number"] == "+573147778899"
    assert len(cmd_body["sms_fallback"]["sms_body"]) > 0

    cmd_log = session.exec(select(GpsCommandLog).where(GpsCommandLog.device_id == UUID(inst["device_id"]))).first()
    assert cmd_log is not None
    assert cmd_log.channel == "sms_fallback"

    # Activar Modo Robo y consultar enlace público sin autenticación
    emg_resp = client.post(f"/api/gps/devices/{inst['device_id']}/emergency")
    assert emg_resp.status_code == 200
    share_token = emg_resp.json()["share_token"]

    pub_resp = client.get(f"/api/gps/emergency/{share_token}")
    assert pub_resp.status_code == 200
    pub_body = pub_resp.json()
    assert pub_body["plate"] == "ROBO911"
    assert pub_body["lat"] == pytest.approx(4.711)
    assert pub_body["lng"] == pytest.approx(-74.0721)
