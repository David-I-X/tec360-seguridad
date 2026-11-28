"""
TDD Regression Suite (Codework + Securitywork Wave 1):
Cubriendo los 2 hallazgos Critical (P0), 10 High (P1) y 4 Medium co-localizados (P2)
de la auditoria de seguridad .security-audit/run-1.
"""
from datetime import datetime, timedelta
import inspect
import os
from pathlib import Path
import sys
from unittest.mock import MagicMock, patch
from uuid import uuid4

os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("SKIP_CONFIG_VALIDATION", "true")

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi import HTTPException  # noqa: E402
from sqlalchemy import event  # noqa: E402
from sqlalchemy.dialects.sqlite.base import SQLiteTypeCompiler  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402
from sqlmodel import Session, SQLModel, create_engine, select  # noqa: E402
from starlette.requests import Request as StarletteRequest  # noqa: E402
import pytest  # noqa: E402

from app import models as _all_models  # noqa: F401, E402
from app.core.config import Settings, settings  # noqa: E402
from app.core.auth_utils import create_access_token, create_refresh_token  # noqa: E402
from app.core.security import (  # noqa: E402
    decode_token,
    get_current_user,
    get_optional_user,
    require_roles,
)
from app.models.course import Course  # noqa: E402
from app.models.credit import WELCOME_BONUS_AMOUNT, TechnicianCredit  # noqa: E402
from app.models.dispatch import DispatchOffer  # noqa: F401, E402
from app.models.gps import (  # noqa: E402
    GpsClaimInvite,
    GpsDevice,
    GpsDeviceModel,
    GpsDeviceStatus,
    GpsSubscription,
    SimCard,
    SimPlan,
)
from app.models.organization import (  # noqa: E402
    Organization,
    OrganizationMember,
    OrgMemberStatus,
    OrgRole,
)
from app.models.payment import Payment, PaymentMethod, PaymentStatus  # noqa: E402
from app.models.service import Service, ServiceStatus, ServiceType, VehicleType  # noqa: E402
from app.models.technician import Technician  # noqa: E402
from app.models.user import User  # noqa: E402
from app.schemas.payment import DigitalPaymentConfirm, DigitalPaymentIntent  # noqa: E402
from app.schemas.service import ServiceUpdate  # noqa: E402
from app.services.gps_install_service import gps_install_service  # noqa: E402
from app.services.gps_live_cache import gps_live_cache  # noqa: E402
from app.services.payment_service import payment_service  # noqa: E402
from app.services.service_service import service_service  # noqa: E402


def _run_async(coro):
    """Drives pure async database/handler coroutines without Windows Proactor socketpair."""
    while True:
        try:
            coro.send(None)
        except StopIteration as exc:
            return exc.value


def _fake_request(method: str = "POST", path: str = "/", json_payload=None, headers=None):
    scope = {
        "type": "http",
        "method": method,
        "path": path,
        "headers": [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()],
        "client": ("127.0.0.1", 12345),
        "app": MagicMock(),
    }
    req = StarletteRequest(scope)
    if json_payload is not None:
        async def _json():
            return json_payload
        req.json = _json  # type: ignore[method-assign]
    return req


@pytest.fixture()
def db_session():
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
            col_type_repr = repr(col.type)
            if "Geometry" in col_type_repr:
                from sqlalchemy import String
                col.type = String()
        table.indexes = {
            idx
            for idx in table.indexes
            if not any("Geometry" in repr(c.type) for c in idx.columns)
            and idx.dialect_options.get("postgresql", {}).get("using") != "gist"
        }

    SQLModel.metadata.create_all(engine)
    gps_live_cache.states.clear()
    gps_live_cache.dirty_unique_ids.clear()

    with Session(engine) as session:
        course = Course(
            title="Protocolo Oficial GPS",
            slug="protocolo-oficial-gps",
            description="Curso obligatorio",
            category="gps_alarmas",
            difficulty="beginner",
            is_published=True,
            is_required_for_technicians=True,
            sort_order=1,
        )
        session.add(course)
        session.commit()
        yield session


def _make_user(
    session: Session,
    role: str = "client",
    phone: str | None = None,
    is_active: bool = True,
    full_name: str = "Usuario Prueba",
) -> User:
    u = User(
        id=uuid4(),
        email=f"u_{uuid4().hex[:8]}@tec360.test",
        phone=phone or f"+57300{uuid4().int % 10000000:07d}",
        full_name=full_name,
        hashed_password="secret-bcrypt-hash-value",
        role=role,
        is_active=is_active,
    )
    session.add(u)
    session.commit()
    session.refresh(u)
    return u


def _make_service(session: Session, client_user: User, tech_user: User | None = None, status: ServiceStatus = ServiceStatus.pending) -> Service:
    s = Service(
        id=uuid4(),
        client_id=client_user.id,
        technician_id=tech_user.id if tech_user else None,
        service_type=ServiceType.gps_installation,
        status=status,
        title="Instalación GPS Privada",
        description="Servicio confidencial",
        service_address="Calle 10 # 20-30",
        service_city="Medellín",
        scheduled_date=datetime.utcnow() + timedelta(hours=3),
        estimated_price=200000.0,
        vehicle_type=VehicleType.car,
        vehicle_model="Mazda 3",
        vehicle_plate="XYZ987",
    )
    session.add(s)
    session.commit()
    session.refresh(s)
    return s


# =========================================================================
# 1. P0: OTP disabled in production when SMS_ENABLED=False
# =========================================================================
def test_p0_otp_disabled_in_production_when_sms_disabled(db_session: Session, monkeypatch):
    from app.api import auth as auth_api

    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "SMS_ENABLED", False)

    req_req = _fake_request("POST", "/auth/request-otp")
    with pytest.raises(HTTPException) as exc_req:
        _run_async(auth_api.request_otp(data=auth_api.OTPRequest(phone="+573001112233"), request=req_req))
    assert exc_req.value.status_code == 503
    assert "123456" not in str(exc_req.value.detail)

    req_ver = _fake_request("POST", "/auth/verify-otp")
    with pytest.raises(HTTPException) as exc_ver:
        _run_async(
            auth_api.verify_otp(
                data=auth_api.OTPVerify(phone="+573001112233", code="123456"),
                request=req_ver,
                session=db_session,
            )
        )
    assert exc_ver.value.status_code == 503


# =========================================================================
# 2. P0: require_roles rejects company_admin substring bypass
# =========================================================================
def test_p0_require_roles_rejects_company_admin_on_admin_route(db_session: Session, monkeypatch):
    monkeypatch.setattr(settings, "SECRET_KEY", "dummy-test-secret-key-0123456789abcdef")

    company_admin = _make_user(db_session, role="company_admin")
    platform_admin = _make_user(db_session, role="admin")

    ca_tok = create_access_token(subject=company_admin.id, extra_claims={"role": "company_admin"})
    adm_tok = create_access_token(subject=platform_admin.id, extra_claims={"role": "admin"})

    checker = require_roles("admin")
    kwargs_ca = {"token": ca_tok}
    if "session" in inspect.signature(checker).parameters:
        kwargs_ca["session"] = db_session

    with pytest.raises(HTTPException) as exc:
        _run_async(checker(**kwargs_ca))
    assert exc.value.status_code == 403

    kwargs_adm = {"token": adm_tok}
    if "session" in inspect.signature(checker).parameters:
        kwargs_adm["session"] = db_session
    res = _run_async(checker(**kwargs_adm))
    assert res["role"] == "admin"


# =========================================================================
# 3. P2 (co-located): Refresh JWT rejected on access / WS paths
# =========================================================================
def test_p2_refresh_token_rejected_as_access_token(db_session: Session, monkeypatch):
    monkeypatch.setattr(settings, "SECRET_KEY", "dummy-test-secret-key-0123456789abcdef")
    user = _make_user(db_session, role="client")
    refresh_tok = create_refresh_token(subject=user.id, extra_claims={"role": "client"})

    gcu_kwargs = {"token": refresh_tok}
    if "session" in inspect.signature(get_current_user).parameters:
        gcu_kwargs["session"] = db_session
    with pytest.raises(HTTPException) as exc1:
        _run_async(get_current_user(**gcu_kwargs))
    assert exc1.value.status_code == 401

    checker = require_roles("client")
    rc_kwargs = {"token": refresh_tok}
    if "session" in inspect.signature(checker).parameters:
        rc_kwargs["session"] = db_session
    with pytest.raises(HTTPException) as exc2:
        _run_async(checker(**rc_kwargs))
    assert exc2.value.status_code == 401

    opt_kwargs = {"token": refresh_tok}
    if "session" in inspect.signature(get_optional_user).parameters:
        opt_kwargs["session"] = db_session
    assert _run_async(get_optional_user(**opt_kwargs)) is None

    with pytest.raises(ValueError):
        decode_token(refresh_tok)


# =========================================================================
# 4. P1: Deactivated user JWT rejection, login blocking & safe /auth/me
# =========================================================================
def test_p1_deactivated_user_rejected_on_jwt_login_and_safe_auth_me(db_session: Session, monkeypatch):
    from app.api import auth as auth_api

    monkeypatch.setattr(settings, "SECRET_KEY", "dummy-test-secret-key-0123456789abcdef")
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")
    monkeypatch.setattr(settings, "SMS_ENABLED", False)

    active_user = _make_user(db_session, role="client", phone="+573001239876")
    tok = create_access_token(subject=active_user.id, extra_claims={"role": active_user.role})

    # Active user GET /auth/me must NOT leak hashed_password
    me_res = _run_async(
        auth_api.get_me(
            current_user_data={"id": str(active_user.id), "role": active_user.role},
            session=db_session,
        )
    )
    user_payload = me_res["user"]
    if isinstance(user_payload, dict):
        assert "hashed_password" not in user_payload
    else:
        dumped = user_payload.model_dump() if hasattr(user_payload, "model_dump") else dict(user_payload)
        assert "hashed_password" not in dumped

    # Delete account -> must use unique anonymized phone, NOT +570000000000
    _run_async(
        auth_api.delete_my_account(
            current_user_data={"id": str(active_user.id), "role": active_user.role},
            session=db_session,
        )
    )
    db_session.refresh(active_user)
    assert active_user.is_active is False
    assert active_user.phone != "+570000000000"
    assert active_user.phone == f"deleted_{active_user.id}"

    # Existing JWT must now fail get_current_user (401)
    assert "session" in inspect.signature(get_current_user).parameters
    with pytest.raises(HTTPException) as jwt_exc:
        _run_async(get_current_user(token=tok, session=db_session))
    assert jwt_exc.value.status_code == 401

    checker = require_roles("client")
    assert "session" in inspect.signature(checker).parameters
    with pytest.raises(HTTPException) as role_exc:
        _run_async(checker(token=tok, session=db_session))
    assert role_exc.value.status_code == 401

    # Suspended user cannot re-authenticate via verify_otp or firebase_verify
    suspended = _make_user(db_session, role="client", phone="+573005559999", is_active=False)
    req_otp = _fake_request("POST", "/auth/request-otp")
    _run_async(auth_api.request_otp(data=auth_api.OTPRequest(phone=suspended.phone), request=req_otp))
    req_ver = _fake_request("POST", "/auth/verify-otp")
    with pytest.raises(HTTPException) as otp_login_exc:
        _run_async(
            auth_api.verify_otp(
                data=auth_api.OTPVerify(phone=suspended.phone, code=auth_api.FIXED_OTP_CODE),
                request=req_ver,
                session=db_session,
            )
        )
    assert otp_login_exc.value.status_code == 403

    mock_fb = MagicMock()
    mock_fb.verify_id_token.return_value = {"phone_number": suspended.phone}
    with patch("app.services.firebase_service.firebase_service", mock_fb):
        req_fb = _fake_request("POST", "/auth/firebase-verify")
        with pytest.raises(HTTPException) as fb_exc:
            _run_async(
                auth_api.firebase_verify(
                    data=auth_api.FirebaseVerifyRequest(id_token="dummy-fb"),
                    request=req_fb,
                    session=db_session,
                )
            )
        assert fb_exc.value.status_code == 403


# =========================================================================
# 5. P1: Onboarding requires prior workshop invitation & preserves quota
# =========================================================================
def test_p1_onboarding_requires_prior_org_invitation(db_session: Session):
    from app.api import auth as auth_api

    owner = _make_user(db_session, role="company_admin")
    org = Organization(
        id=uuid4(),
        name="Taller Invitación Segura",
        owner_id=owner.id,
        dispatch_mode="direct",
        wallet_balance=200000.0,
        is_active=True,
    )
    db_session.add(org)
    db_session.commit()

    uninvited = _make_user(db_session, role="client", phone="+573110001122")
    bg = MagicMock()
    with pytest.raises(HTTPException) as uninv_exc:
        _run_async(
            auth_api.complete_onboarding(
                data=auth_api.OnboardingRequest(
                    full_name="Intruso Sin Invitacion",
                    user_type="technician",
                    organization_id=str(org.id),
                ),
                background_tasks=bg,
                current_user_data={"id": str(uninvited.id), "role": "client"},
                session=db_session,
            )
        )
    assert uninv_exc.value.status_code == 403

    # With a prior owner invitation -> activation succeeds keeping credit_quota=50000 & no wallet_balance leak
    invited_tech = _make_user(db_session, role="client", phone="+573110003344")
    invite_mem = OrganizationMember(
        organization_id=org.id,
        user_id=invited_tech.id,
        org_role=OrgRole.technician.value,
        status=OrgMemberStatus.invited.value,
        credit_quota=50000.0,
        quota_used=0.0,
        invited_phone=invited_tech.phone,
    )
    db_session.add(invite_mem)
    db_session.commit()

    res = _run_async(
        auth_api.complete_onboarding(
            data=auth_api.OnboardingRequest(
                full_name="Técnico Invitado",
                user_type="technician",
                organization_id=str(org.id),
            ),
            background_tasks=bg,
            current_user_data={"id": str(invited_tech.id), "role": "client"},
            session=db_session,
        )
    )
    db_session.refresh(invite_mem)
    assert invite_mem.status == OrgMemberStatus.active.value
    assert invite_mem.credit_quota == 50000.0
    assert "wallet_balance" not in (res.get("organization") or {})


# =========================================================================
# 6. P1: Workshop add member cannot hijack existing user or set KYC verified
# =========================================================================
def test_p1_org_member_add_does_not_hijack_existing_user_or_self_verify(db_session: Session):
    from app.api.organizations import (
        AddMemberRequest,
        add_organization_member,
        validate_member_courses_by_workshop,
    )

    owner = _make_user(db_session, role="company_admin")
    org = Organization(
        id=uuid4(),
        name="Taller Seguro SA",
        owner_id=owner.id,
        wallet_balance=200000.0,
        is_active=True,
    )
    db_session.add(org)
    db_session.flush()
    db_session.add(
        OrganizationMember(
            organization_id=org.id,
            user_id=owner.id,
            org_role=OrgRole.owner.value,
            status=OrgMemberStatus.active.value,
        )
    )
    db_session.commit()

    victim = _make_user(db_session, role="client", phone="+573008889900", full_name="Nombre Original")
    victim_credit = TechnicianCredit(
        technician_id=victim.id,
        balance=WELCOME_BONUS_AMOUNT,
        total_recharged=WELCOME_BONUS_AMOUNT,
        total_consumed=0.0,
        welcome_bonus_granted=True,
    )
    db_session.add(victim_credit)
    db_session.commit()

    owner_ctx = {"id": str(owner.id), "role": "company_admin"}
    resp = _run_async(
        add_organization_member(
            payload=AddMemberRequest(
                phone="+573008889900",
                full_name="Sobrescrito",
                org_role=OrgRole.technician,
                validate_courses_immediately=True,
            ),
            current_user=owner_ctx,
            session=db_session,
        )
    )

    db_session.refresh(victim)
    db_session.refresh(victim_credit)
    assert victim.full_name == "Nombre Original"
    assert victim.role == "client"
    assert victim_credit.balance == WELCOME_BONUS_AMOUNT
    assert resp["member"]["status"] == OrgMemberStatus.invited.value
    assert resp["member"]["email"] is None
    assert resp["member"]["avatar_url"] is None
    assert resp["member"]["full_name"] != "Nombre Original"

    victim_tech = db_session.exec(select(Technician).where(Technician.user_id == victim.id)).first()
    assert victim_tech is None or victim_tech.is_verified is False

    # Validating courses on an unaccepted invite must fail (400)
    with pytest.raises(HTTPException) as val_exc:
        _run_async(
            validate_member_courses_by_workshop(
                member_id=resp["member"]["id"] if not isinstance(resp["member"]["id"], str) else __import__("uuid").UUID(resp["member"]["id"]),
                current_user=owner_ctx,
                session=db_session,
            )
        )
    assert val_exc.value.status_code == 400

    # New subaccount with validate_courses_immediately=True MUST NOT set global KYC tech.is_verified=True
    sub_resp = _run_async(
        add_organization_member(
            payload=AddMemberRequest(
                phone="+573007771122",
                full_name="Nuevo Subcuenta",
                org_role=OrgRole.technician,
                validate_courses_immediately=True,
            ),
            current_user=owner_ctx,
            session=db_session,
        )
    )
    sub_tech = db_session.exec(
        select(Technician).where(Technician.user_id == __import__("uuid").UUID(sub_resp["member"]["user_id"]))
    ).first()
    assert sub_tech is not None
    assert sub_tech.is_verified is False
    assert sub_tech.verification_status != "approved"


# =========================================================================
# 7. P1: company_admin IDOR & PATCH /services/{id} mass assignment blocked
# =========================================================================
def test_p1_company_admin_service_idor_and_mass_assignment_blocked(db_session: Session):
    from app.api.dispatch import get_service_dispatch_offers
    from app.api.location import get_technician_location
    from app.api.services import download_receipt, find_nearby_technicians, get_service_eta

    client_u = _make_user(db_session, role="client")
    assigned_tech = _make_user(db_session, role="technician")
    other_ca = _make_user(db_session, role="company_admin")
    svc = _make_service(db_session, client_u, assigned_tech, status=ServiceStatus.completed)

    ca_ctx = {"id": str(other_ca.id), "role": "company_admin"}

    # company_admin must get 403 across unrelated service read/write/location/dispatch/receipt/eta
    for fn in [
        lambda: service_service.get_service_by_id(db_session, str(svc.id), str(other_ca.id), "company_admin"),
        lambda: service_service.update_service(db_session, str(svc.id), ServiceUpdate(client_notes="x"), str(other_ca.id), "company_admin"),
        lambda: find_nearby_technicians(service_id=str(svc.id), max_distance=20, current_user=ca_ctx, session=db_session),
        lambda: download_receipt(service_id=str(svc.id), current_user=ca_ctx, session=db_session),
        lambda: get_service_eta(service_id=str(svc.id), tech_lat=6.24, tech_lon=-75.56, current_user=ca_ctx, session=db_session),
        lambda: get_technician_location(service_id=str(svc.id), current_user=ca_ctx, session=db_session),
        lambda: get_service_dispatch_offers(service_id=str(svc.id), current_user=ca_ctx, session=db_session),
    ]:
        with pytest.raises(HTTPException) as exc:
            _run_async(fn())
        assert exc.value.status_code == 403

    # list_services for unrelated company_admin returns 0 services
    listed = _run_async(service_service.list_services(db_session, str(other_ca.id), "company_admin"))
    assert listed["total"] == 0

    # Mass assignment of status/final_price via update_service blocked for client/tech
    with pytest.raises(HTTPException) as ma_exc:
        _run_async(
            service_service.update_service(
                db_session,
                str(svc.id),
                ServiceUpdate(status="cancelled", final_price=1),
                str(client_u.id),
                "client",
            )
        )
    assert ma_exc.value.status_code == 403


# =========================================================================
# 8. P1 & P2: Digital self-confirm blocked in prod + Payment IDOR & no DIAN GET side effect
# =========================================================================
def test_p1_digital_payment_self_confirm_blocked_in_prod_and_payment_idor(db_session: Session, monkeypatch):
    from app.api.payments import (
        confirm_digital_payment,
        create_digital_payment_intent,
        get_service_payment,
    )

    client_u = _make_user(db_session, role="client")
    unrelated_u = _make_user(db_session, role="client")
    svc = _make_service(db_session, client_u)

    pmt = Payment(
        service_id=svc.id,
        client_id=client_u.id,
        amount=200000.0,
        payment_method=PaymentMethod.pse,
        provider_reference="sandbox-ref-01",
        status=PaymentStatus.pending,
        invoice_number="SETP0001",
    )
    db_session.add(pmt)
    db_session.commit()

    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", True)
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "SIMULATION_ENABLED", False)

    with pytest.raises(HTTPException) as int_exc:
        _run_async(
            create_digital_payment_intent(
                data=DigitalPaymentIntent(service_id=str(svc.id), amount=200000.0, payment_method="pse"),
                current_user={"id": str(client_u.id), "role": "client"},
                session=db_session,
            )
        )
    assert int_exc.value.status_code == 403

    with pytest.raises(HTTPException) as conf_exc:
        _run_async(
            confirm_digital_payment(
                data=DigitalPaymentConfirm(transaction_id="sandbox-ref-01"),
                current_user={"id": str(client_u.id), "role": "client"},
                session=db_session,
            )
        )
    assert conf_exc.value.status_code == 403

    # Payment IDOR: unrelated user gets 403; owner gets response WITHOUT calling ensure_tech_commission_invoice
    with pytest.raises(HTTPException) as idor_exc:
        _run_async(
            get_service_payment(
                service_id=str(svc.id),
                current_user={"id": str(unrelated_u.id), "role": "client"},
                session=db_session,
            )
        )
    assert idor_exc.value.status_code == 403

    dian_spy = MagicMock()
    monkeypatch.setattr(payment_service, "ensure_tech_commission_invoice", dian_spy)
    ok_res = _run_async(
        get_service_payment(
            service_id=str(svc.id),
            current_user={"id": str(client_u.id), "role": "client"},
            session=db_session,
        )
    )
    assert ok_res is not None
    dian_spy.assert_not_called()


# =========================================================================
# 9. P1: GPS subscription self-confirm blocked in production without Wompi
# =========================================================================
def test_p1_gps_subscription_self_confirm_blocked_in_prod(db_session: Session, monkeypatch):
    from app.api.gps import ConfirmRenewalRequest, confirm_subscription_payment

    owner = _make_user(db_session, role="client")
    model = GpsDeviceModel(brand="Teltonika", model="FMB920", traccar_protocol="teltonika", port=5027)
    plan = SimPlan(operator="Claro", package_name="M2M 50MB", recharge_cost_cop=7000.0, apn="internet.comcel.com.co")
    db_session.add(model)
    db_session.add(plan)
    db_session.flush()
    sim = SimCard(iccid="895700000000001", phone_number="+573150000001", sim_plan_id=plan.id, holder_name="Owner", holder_document="111")
    db_session.add(sim)
    db_session.flush()
    dev = GpsDevice(
        imei_raw="868000000000001",
        traccar_unique_id="868000000000001",
        plate="GPS123",
        alias="Moto",
        model_id=model.id,
        sim_card_id=sim.id,
        owner_id=owner.id,
        installer_id=owner.id,
    )
    db_session.add(dev)
    db_session.flush()
    sub = GpsSubscription(
        device_id=dev.id,
        sim_cost_cop=7000.0,
        tec360_margin_cop=10000.0,
        total_cop=18000.0,
        starts_at=datetime.utcnow(),
        expires_at=datetime.utcnow() + timedelta(days=30),
        grace_ends_at=datetime.utcnow() + timedelta(days=35),
        status="pending_payment",
        payment_reference="GPS-REN-TEST01",
    )
    db_session.add(sub)
    db_session.commit()

    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "SIMULATION_ENABLED", False)

    with pytest.raises(HTTPException) as exc:
        _run_async(
            confirm_subscription_payment(
                data=ConfirmRenewalRequest(payment_reference="GPS-REN-TEST01", external_tx_id=""),
                current_user={"id": str(owner.id), "role": "client"},
                session=db_session,
            )
        )
    assert exc.value.status_code == 403


# =========================================================================
# 10. P1 & P2: GPS claim requires matching phone & transfer rotates secrets
# =========================================================================
def test_p1_gps_claim_requires_matching_phone_and_transfer_rotates_secrets(db_session: Session):
    owner1 = _make_user(db_session, role="client", phone="+573001112233")
    wrong_claimer = _make_user(db_session, role="client", phone="+573999999999")
    owner2 = _make_user(db_session, role="client", phone="+573004445566")

    model = GpsDeviceModel(brand="Coban", model="GPS303", traccar_protocol="gps103", port=5001)
    plan = SimPlan(operator="Movistar", package_name="M2M", recharge_cost_cop=7000.0, apn="internet.movistar.com.co")
    db_session.add(model)
    db_session.add(plan)
    db_session.flush()
    sim = SimCard(iccid="895700000000002", phone_number="+573150000002", sim_plan_id=plan.id, holder_name="Owner 1", holder_document="12345678")
    db_session.add(sim)
    db_session.flush()
    dev = GpsDevice(
        imei_raw="868000000000002",
        traccar_unique_id="868000000000002",
        plate="CLM999",
        alias="Carro",
        model_id=model.id,
        sim_card_id=sim.id,
        installer_id=owner1.id,
        device_password="123456",
        emergency_share_token="EMERG-TOKEN-123",
        emergency_share_expires_at=datetime.utcnow() + timedelta(hours=12),
    )
    db_session.add(dev)
    db_session.flush()
    invite = GpsClaimInvite(
        device_id=dev.id,
        client_phone="+573001112233",
        client_name="Owner 1",
        client_document="12345678",
        claim_code="AABBCCDDEEFF",
        expires_at=datetime.utcnow() + timedelta(days=10),
    )
    db_session.add(invite)
    db_session.commit()

    with pytest.raises(HTTPException) as claim_exc:
        gps_install_service.claim_device_by_code(db_session, wrong_claimer, "AABBCCDDEEFF")
    assert claim_exc.value.status_code == 403

    claimed = gps_install_service.claim_device_by_code(db_session, owner1, "AABBCCDDEEFF")
    assert claimed.owner_id == owner1.id

    # Transfer to owner2 -> must clear emergency share token & rotate device_password
    _run_async(
        gps_install_service.transfer_device_ownership(
            session=db_session,
            current_owner_id=owner1.id,
            device_id=dev.id,
            new_owner_phone=owner2.phone,
            new_holder_name="Owner 2",
            new_holder_document="87654321",
        )
    )
    db_session.refresh(dev)
    assert dev.owner_id == owner2.id
    assert dev.emergency_share_token is None
    assert dev.emergency_share_expires_at is None
    assert dev.device_password != "123456"


# =========================================================================
# 11. P1: GPS tech /install/{id}/status masks coordinates after 24h
# =========================================================================
def test_p1_gps_tech_install_status_masks_coords_after_24h(db_session: Session):
    from app.api.gps_tech import get_installation_signal_status

    installer = _make_user(db_session, role="technician")
    admin = _make_user(db_session, role="admin")
    model = GpsDeviceModel(brand="Queclink", model="GV55", traccar_protocol="gl200", port=5004)
    plan = SimPlan(operator="Tigo", package_name="M2M", recharge_cost_cop=7000.0, apn="web.colombiamovil.com.co")
    db_session.add(model)
    db_session.add(plan)
    db_session.flush()
    sim = SimCard(iccid="895700000000003", phone_number="+573150000003", sim_plan_id=plan.id, holder_name="Owner SUV", holder_document="333")
    db_session.add(sim)
    db_session.flush()

    dev = GpsDevice(
        imei_raw="868000000000003",
        traccar_unique_id="868000000000003",
        plate="PRV24H",
        alias="SUV",
        model_id=model.id,
        sim_card_id=sim.id,
        installer_id=installer.id,
        status=GpsDeviceStatus.active.value,
        last_lat=6.25,
        last_lng=-75.57,
        installed_at=datetime.utcnow() - timedelta(hours=30),
    )
    db_session.add(dev)
    db_session.commit()

    tech_res = _run_async(
        get_installation_signal_status(
            device_id=dev.id,
            current_user={"id": str(installer.id), "role": "technician"},
            session=db_session,
        )
    )
    assert tech_res["lat"] is None
    assert tech_res["lng"] is None

    admin_res = _run_async(
        get_installation_signal_status(
            device_id=dev.id,
            current_user={"id": str(admin.id), "role": "admin"},
            session=db_session,
        )
    )
    assert admin_res["lat"] == pytest.approx(6.25)
    assert admin_res["lng"] == pytest.approx(-75.57)


# =========================================================================
# 12. P1: Webhooks fail closed & Traccar checks DB before caching
# =========================================================================
def test_p1_webhooks_fail_closed_and_traccar_checks_db_before_cache(db_session: Session, monkeypatch):
    from app.api.webhooks import _verify_traccar_secret, receive_sas_webhook, receive_traccar_position

    # Traccar secret fail-closed when empty or mismatched
    monkeypatch.setattr(settings, "TRACCAR_WEBHOOK_SECRET", "")
    with pytest.raises(HTTPException) as tr_empty:
        _verify_traccar_secret(None, None)
    assert tr_empty.value.status_code == 401

    monkeypatch.setattr(settings, "TRACCAR_WEBHOOK_SECRET", "real-traccar-secret-xyz")
    with pytest.raises(HTTPException) as tr_bad:
        _verify_traccar_secret("wrong", None)
    assert tr_bad.value.status_code == 401

    # Unregistered uniqueId must not enter RAM cache
    gps_live_cache.states.clear()
    req_pos = _fake_request(
        "POST",
        "/api/webhooks/traccar/positions",
        json_payload={"device": {"uniqueId": "UNREGISTERED-RAM-FLOOD"}, "position": {"latitude": 6.2, "longitude": -75.5}},
    )
    pos_res = _run_async(
        receive_traccar_position(
            request=req_pos,
            x_traccar_secret="real-traccar-secret-xyz",
            secret=None,
            session=db_session,
        )
    )
    assert pos_res["status"] == "ignored_unregistered"
    assert "UNREGISTERED-RAM-FLOOD" not in gps_live_cache.states

    # SAS Vertical webhook fail-closed on empty or bad secret & rejects non-https URLs
    req_sas = _fake_request(
        "POST",
        "/api/webhooks/sas-vertical",
        json_payload={"event": "invoice.status_updated", "invoice_number": "F-1"},
    )
    if hasattr(settings, "SAS_WEBHOOK_SECRET"):
        monkeypatch.setattr(settings, "SAS_WEBHOOK_SECRET", "")
    with pytest.raises(HTTPException) as sas_empty:
        _run_async(receive_sas_webhook(request=req_sas))
    assert sas_empty.value.status_code == 401

    if hasattr(settings, "SAS_WEBHOOK_SECRET"):
        monkeypatch.setattr(settings, "SAS_WEBHOOK_SECRET", "real-sas-secret-123")
        req_sas_bad = _fake_request(
            "POST",
            "/api/webhooks/sas-vertical",
            json_payload={"event": "invoice.status_updated", "invoice_number": "F-1"},
            headers={"X-SAS-Webhook-Secret": "wrong"},
        )
        with pytest.raises(HTTPException) as sas_bad:
            _run_async(
                receive_sas_webhook(
                    request=req_sas_bad,
                    x_sas_webhook_secret="wrong",
                )
            )
        assert sas_bad.value.status_code == 401


# =========================================================================
# 13. P2 (co-located): Config defaults remove hardcoded secrets & insecure defaults
# =========================================================================
def test_p2_config_defaults_no_hardcoded_vapid_or_traccar_secret(monkeypatch):
    for var in ("VAPID_PRIVATE_KEY", "TRACCAR_WEBHOOK_SECRET", "PAYMENTS_ENABLED", "DEBUG", "SAS_WEBHOOK_SECRET"):
        monkeypatch.delenv(var, raising=False)

    fresh = Settings(_env_file=None)
    assert fresh.VAPID_PRIVATE_KEY == ""
    assert fresh.TRACCAR_WEBHOOK_SECRET == ""
    assert fresh.SAS_WEBHOOK_SECRET == ""
    assert fresh.PAYMENTS_ENABLED is False
    assert fresh.DEBUG is False
