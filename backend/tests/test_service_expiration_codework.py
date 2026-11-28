"""
Suite TDD (Codework) — Caducidad automática de servicios vencidos.

Criterios de aceptación cubiertos:
CA-1  Servicios programados (`sched_utc > created_utc + 15m`) expiran en `sched_utc + 1h`.
CA-2  Servicios inmediatos (sin `scheduled_date` o `sched_utc <= created_utc + 15m`) expiran en `created_utc + 4h`.
CA-3  Normalización de zona horaria Colombia (`UTC-5` naive vs UTC aware/`vehicle_recovery`/`scheduled_date_is_utc`).
CA-4  Transición a `cancelled` con `service_metadata`, cierre de `Quotation`/`DispatchOffer`, notificaciones y aislamiento de fallos.
CA-5  Estados protegidos (`en_route`, `arrived`, `in_progress`, `paused`, `completed`, `confirmed`, `cancelled`) nunca caducan.
CA-6  Job de scheduler cada 5m + guards perezosos en listados, `accept_service` (410), `accept_offer` (410) y `create_quotation` (410).
"""
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import event
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine, select

from app.api.organizations import get_organization_services
from app.core import scheduler as scheduler_module
from app.models.credit import CreditTransaction, TechnicianCredit
from app.models.dispatch import DispatchOffer, DispatchOfferStatus
from app.models.notification import Notification
from app.models.organization import (
    Organization,
    OrganizationMember,
    OrgMemberStatus,
    OrgRole,
)
from app.models.quotation import Quotation, QuotationStatus
from app.models.service import Service, ServiceStatus, ServiceType
from app.models.technician import Technician
from app.models.user import User
from app.schemas.quotation import QuotationCreate
from app.schemas.service import ServiceCreate, ServiceUpdate
from app.services.dispatch_service import dispatch_service
from app.services.notification_service import NotificationService
from app.services.quotation_service import quotation_service
from app.services.service_expiration_service import (
    compute_service_expires_at,
    is_service_expired,
    resolve_scheduled_date_utc,
    service_expiration_service,
)
from app.services.service_service import service_service


def _run_async(coro):
    """Ejecuta corrutinas sin crear event loops adicionales en sandbox Windows."""
    try:
        while True:
            coro.send(None)
    except StopIteration as exc:
        return exc.value


@pytest.fixture(autouse=True)
def _mock_realtime_side_effects(monkeypatch):
    """Neutraliza WebSocket/Push externos manteniendo persistencia real de Notification."""
    async def _noop(*_args, **_kwargs):
        return None

    monkeypatch.setattr("app.core.websocket_manager.ws_manager.send_to_user", _noop)
    monkeypatch.setattr("app.services.push_service.push_service.send_push_notification", _noop)


@pytest.fixture()
def sqlite_session():
    from sqlalchemy.dialects.sqlite.base import SQLiteTypeCompiler

    SQLiteTypeCompiler.visit_JSONB = SQLiteTypeCompiler.visit_JSON
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def _register_spatialite_stubs(dbapi_conn, _conn_record):
        from shapely import wkt as shapely_wkt

        def _ewkt_to_wkb_hex(val=None):
            if isinstance(val, str):
                wkt_part = val.split(";", 1)[-1].strip()
                if wkt_part.upper().startswith("POINT"):
                    return shapely_wkt.loads(wkt_part).wkb_hex
            return val

        for fn_name in (
            "RecoverGeometryColumn",
            "CheckSpatialMetaData",
            "AddGeometryColumn",
            "DiscardGeometryColumn",
            "CreateSpatialIndex",
            "DisableSpatialIndex",
        ):
            dbapi_conn.create_function(fn_name, -1, lambda *args: 1)
        dbapi_conn.create_function("GeomFromEWKT", -1, _ewkt_to_wkb_hex)
        dbapi_conn.create_function("ST_GeomFromEWKT", -1, _ewkt_to_wkb_hex)
        dbapi_conn.create_function("AsEWKB", -1, lambda *args: args[0] if args else None)
        dbapi_conn.create_function("ST_AsEWKB", -1, lambda *args: args[0] if args else None)

    tables = [
        User.__table__,
        Technician.__table__,
        TechnicianCredit.__table__,
        CreditTransaction.__table__,
        Organization.__table__,
        OrganizationMember.__table__,
        Service.__table__,
        Quotation.__table__,
        DispatchOffer.__table__,
        Notification.__table__,
    ]
    SQLModel.metadata.create_all(engine, tables=tables)
    with Session(engine) as session:
        yield session


def _make_user(session: Session, role: str = "client", name: str = "Usuario Test") -> User:
    user = User(
        id=uuid4(),
        email=f"u_{uuid4().hex[:8]}@tec360.test",
        phone=f"+57300{uuid4().int % 10000000:07d}",
        full_name=name,
        hashed_password="hash",
        role=role,
        is_active=True,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


def _make_service(
    session: Session,
    client_id,
    *,
    status: ServiceStatus = ServiceStatus.pending,
    service_type: ServiceType = ServiceType.gps_installation,
    created_at: datetime,
    scheduled_date: datetime | None = None,
    technician_id=None,
    metadata: dict | None = None,
) -> Service:
    svc = Service(
        id=uuid4(),
        client_id=client_id,
        technician_id=technician_id,
        service_type=service_type,
        status=status,
        title="Instalación GPS Vehicular",
        description="Servicio de prueba",
        service_address="Cra 43A # 1-50, Medellín",
        created_at=created_at,
        updated_at=created_at,
        scheduled_date=scheduled_date,
        estimated_price=220000.0,
        service_metadata=metadata,
    )
    session.add(svc)
    session.commit()
    session.refresh(svc)
    return svc


# ── CA-1, CA-2, CA-3: Reglas de cálculo y zona horaria Colombia ────────────────

def test_scheduled_colombia_naive_service_expires_with_1h_grace(sqlite_session):
    """CA-1 & CA-3: `scheduled_date` naive (UTC-5) a las 10:00 COT (= 15:00 UTC) expira a las 16:00 UTC."""
    client = _make_user(sqlite_session, role="client")
    created_utc = datetime(2026, 11, 22, 14, 0, 0)  # 09:00 COT
    scheduled_cot_naive = datetime(2026, 11, 22, 10, 0, 0)  # 10:00 COT = 15:00 UTC

    svc = _make_service(
        sqlite_session,
        client.id,
        created_at=created_utc,
        scheduled_date=scheduled_cot_naive,
    )

    assert resolve_scheduled_date_utc(svc) == datetime(2026, 11, 22, 15, 0, 0)
    assert compute_service_expires_at(svc) == datetime(2026, 11, 22, 16, 0, 0)
    assert is_service_expired(svc, now_utc=datetime(2026, 11, 22, 15, 59, 59)) is False
    assert is_service_expired(svc, now_utc=datetime(2026, 11, 22, 16, 0, 0)) is True


def test_immediate_service_and_near_schedule_expire_at_4h(sqlite_session):
    """CA-2: Sin `scheduled_date` o con `sched_utc <= created_utc + 15m`, caduca a las +4h de creación."""
    client = _make_user(sqlite_session, role="client")
    created_utc = datetime(2026, 11, 22, 12, 0, 0)

    immediate_svc = _make_service(
        sqlite_session,
        client.id,
        created_at=created_utc,
        scheduled_date=None,
    )
    near_scheduled_svc = _make_service(
        sqlite_session,
        client.id,
        service_type=ServiceType.vehicle_recovery,
        created_at=created_utc,
        scheduled_date=created_utc + timedelta(minutes=10),  # <= 15m -> tratado como inmediato
    )

    for svc in (immediate_svc, near_scheduled_svc):
        assert compute_service_expires_at(svc) == created_utc + timedelta(hours=4)
        assert is_service_expired(svc, now_utc=created_utc + timedelta(hours=3, minutes=59)) is False
        assert is_service_expired(svc, now_utc=created_utc + timedelta(hours=4)) is True


def test_timezone_resolution_aware_utc_flag_and_create_service_normalization(sqlite_session):
    """CA-3: Fechas aware, `vehicle_recovery` y `scheduled_date_is_utc` no sufren doble desplazamiento."""
    client = _make_user(sqlite_session, role="client")
    created_utc = datetime(2026, 11, 22, 12, 0, 0)

    cot_offset = timezone(timedelta(hours=-5))
    aware_cot = datetime(2026, 11, 22, 10, 0, 0, tzinfo=cot_offset)  # 15:00 UTC

    svc_aware = _make_service(sqlite_session, client.id, created_at=created_utc)
    svc_aware.scheduled_date = aware_cot
    assert resolve_scheduled_date_utc(svc_aware) == datetime(2026, 11, 22, 15, 0, 0)

    svc_utc_flag = _make_service(
        sqlite_session,
        client.id,
        created_at=created_utc,
        scheduled_date=datetime(2026, 11, 22, 15, 0, 0),
        metadata={"scheduled_date_is_utc": True},
    )
    assert resolve_scheduled_date_utc(svc_utc_flag) == datetime(2026, 11, 22, 15, 0, 0)

    svc_recovery = _make_service(
        sqlite_session,
        client.id,
        service_type=ServiceType.vehicle_recovery,
        created_at=created_utc,
        scheduled_date=datetime(2026, 11, 22, 15, 0, 0),
    )
    assert resolve_scheduled_date_utc(svc_recovery) == datetime(2026, 11, 22, 15, 0, 0)

    # `ServiceService.create_service` normaliza aware -> UTC naive + marca `scheduled_date_is_utc=True`
    created_resp = _run_async(
        service_service.create_service(
            sqlite_session,
            ServiceCreate(
                service_type=ServiceType.gps_installation,
                title="GPS con zona horaria explícita",
                description="Prueba normalización",
                service_address="Calle 10 # 20-30",
                service_lat=6.24,
                service_lon=-75.56,
                scheduled_date=aware_cot,
                estimated_price=180000.0,
            ),
            user={"id": client.id, "full_name": client.full_name},
        )
    )
    persisted = sqlite_session.get(Service, UUID(str(created_resp.id)))
    assert persisted is not None
    assert persisted.scheduled_date == datetime(2026, 11, 22, 15, 0, 0)
    assert (persisted.service_metadata or {}).get("scheduled_date_is_utc") is True


# ── CA-4 & CA-5: Transición terminal, side effects y estados protegidos ────────

def test_expire_overdue_services_closes_quotations_offers_notifies_and_is_idempotent(sqlite_session):
    """CA-4: Expira `pending`/`quoted`/`assigned`, cierra cotizaciones/ofertas y notifica sin duplicar."""
    client = _make_user(sqlite_session, role="client", name="Cliente A")
    tech = _make_user(sqlite_session, role="technician", name="Técnico B")
    other_tech = _make_user(sqlite_session, role="technician", name="Técnico C")
    base_time = datetime(2026, 11, 22, 8, 0, 0)
    now_utc = base_time + timedelta(hours=5)

    svc_quoted = _make_service(
        sqlite_session,
        client.id,
        status=ServiceStatus.quoted,
        created_at=base_time,
    )
    svc_assigned = _make_service(
        sqlite_session,
        client.id,
        status=ServiceStatus.assigned,
        created_at=base_time,
        technician_id=tech.id,
    )

    q_pending = Quotation(
        service_id=svc_quoted.id,
        technician_id=tech.id,
        amount=200000.0,
        description="Cotización pendiente",
        status=QuotationStatus.pending,
    )
    q_counter = Quotation(
        service_id=svc_quoted.id,
        technician_id=other_tech.id,
        amount=210000.0,
        description="Contraoferta abierta",
        status=QuotationStatus.counter_offered,
    )
    q_rejected = Quotation(
        service_id=svc_quoted.id,
        technician_id=other_tech.id,
        amount=190000.0,
        description="Cotización ya rechazada",
        status=QuotationStatus.rejected,
    )
    offer_open = DispatchOffer(
        service_id=svc_quoted.id,
        technician_id=tech.id,
        expires_at=now_utc + timedelta(minutes=10),
        status=DispatchOfferStatus.offered,
    )
    offer_rejected = DispatchOffer(
        service_id=svc_quoted.id,
        technician_id=other_tech.id,
        expires_at=now_utc + timedelta(minutes=10),
        status=DispatchOfferStatus.rejected,
    )
    sqlite_session.add_all([q_pending, q_counter, q_rejected, offer_open, offer_rejected])
    sqlite_session.commit()

    count = _run_async(service_expiration_service.expire_overdue_services(sqlite_session, now_utc=now_utc))
    assert count == 2

    sqlite_session.refresh(svc_quoted)
    sqlite_session.refresh(svc_assigned)
    sqlite_session.refresh(q_pending)
    sqlite_session.refresh(q_counter)
    sqlite_session.refresh(q_rejected)
    sqlite_session.refresh(offer_open)
    sqlite_session.refresh(offer_rejected)

    assert svc_quoted.status == ServiceStatus.cancelled
    assert svc_quoted.service_metadata["expired"] is True
    assert svc_quoted.service_metadata["expired_from_status"] == "quoted"

    assert svc_assigned.status == ServiceStatus.cancelled
    assert svc_assigned.service_metadata["expired_from_status"] == "assigned"

    assert q_pending.status == QuotationStatus.expired
    assert q_counter.status == QuotationStatus.expired
    assert q_rejected.status == QuotationStatus.rejected
    assert offer_open.status == DispatchOfferStatus.expired
    assert offer_rejected.status == DispatchOfferStatus.rejected

    notifs = sqlite_session.exec(select(Notification)).all()
    client_notifs = [n for n in notifs if n.user_id == client.id]
    tech_notifs = [n for n in notifs if n.user_id == tech.id]
    assert len(client_notifs) == 2
    assert len(tech_notifs) == 1
    assert tech_notifs[0].service_id == svc_assigned.id

    # Idempotencia: segunda corrida no cambia nada ni duplica notificaciones
    count_second = _run_async(
        service_expiration_service.expire_overdue_services(sqlite_session, now_utc=now_utc + timedelta(minutes=5))
    )
    assert count_second == 0
    assert len(sqlite_session.exec(select(Notification)).all()) == 3


def test_notification_failure_does_not_rollback_expiration(sqlite_session, monkeypatch):
    """CA-4: Fallos/rollbacks en notificaciones no revierten la expiración ni disparan lazy-loads."""
    client = _make_user(sqlite_session, role="client")
    tech = _make_user(sqlite_session, role="technician")
    svc = _make_service(
        sqlite_session,
        client.id,
        status=ServiceStatus.assigned,
        technician_id=tech.id,
        created_at=datetime.utcnow() - timedelta(hours=6),
    )

    async def _broken_notify(session, *_args, **_kwargs):
        # Simula fallo de flush en BD durante creación de notificación (expira objetos ORM en sesión)
        session.rollback()
        raise RuntimeError("SMTP/WS/DB flush down")

    monkeypatch.setattr(NotificationService, "create_notification", _broken_notify)

    count = _run_async(service_expiration_service.expire_overdue_services(sqlite_session))
    assert count == 1

    persisted = sqlite_session.get(Service, svc.id)
    assert persisted is not None
    assert persisted.status == ServiceStatus.cancelled
    assert (persisted.service_metadata or {}).get("expired") is True


def test_protected_statuses_never_expire(sqlite_session):
    """CA-5: Estados operativos o terminales nunca caducan aunque tengan varios días de antigüedad."""
    client = _make_user(sqlite_session, role="client")
    tech = _make_user(sqlite_session, role="technician")
    very_old = datetime.utcnow() - timedelta(days=5)

    protected = [
        ServiceStatus.en_route,
        ServiceStatus.arrived,
        ServiceStatus.in_progress,
        ServiceStatus.paused,
        ServiceStatus.completed,
        ServiceStatus.confirmed,
        ServiceStatus.cancelled,
    ]
    services = [
        _make_service(
            sqlite_session,
            client.id,
            status=st,
            created_at=very_old,
            technician_id=tech.id if st != ServiceStatus.cancelled else None,
        )
        for st in protected
    ]

    expired = _run_async(service_expiration_service.expire_overdue_services(sqlite_session))
    assert expired == 0

    for svc, expected_status in zip(services, protected):
        sqlite_session.refresh(svc)
        assert svc.status == expected_status
        assert not (svc.service_metadata or {}).get("expired")


# ── CA-6: Scheduler y Guards perezosos (listados + 410 Gone) ───────────────────

def test_scheduler_registers_and_runs_service_expiration_job(sqlite_session, monkeypatch):
    """CA-6: `start_scheduler` registra `service_expiration_check` cada 5m y su tarea barre vencidos."""
    client = _make_user(sqlite_session, role="client")
    svc = _make_service(
        sqlite_session,
        client.id,
        created_at=datetime.utcnow() - timedelta(hours=5),
    )

    recorded_jobs = []
    monkeypatch.setattr(
        scheduler_module.scheduler,
        "add_job",
        lambda func, trigger, **kwargs: recorded_jobs.append((func, trigger, kwargs)),
    )
    monkeypatch.setattr(scheduler_module.scheduler, "start", lambda: None)
    monkeypatch.setattr(scheduler_module.scheduler, "get_jobs", lambda: [])

    scheduler_module.start_scheduler()
    exp_jobs = [j for j in recorded_jobs if j[2].get("id") == "service_expiration_check"]
    assert len(exp_jobs) == 1
    assert exp_jobs[0][1] == "interval"
    assert exp_jobs[0][2].get("minutes") == 5

    class _CtxSession:
        def __enter__(self):
            return sqlite_session

        def __exit__(self, *_args):
            return False

    monkeypatch.setattr(scheduler_module, "SessionLocal", lambda: _CtxSession())
    _run_async(scheduler_module.expire_overdue_services_task())

    sqlite_session.refresh(svc)
    assert svc.status == ServiceStatus.cancelled
    assert (svc.service_metadata or {}).get("expired") is True


def test_list_available_services_and_org_services_exclude_overdue(sqlite_session, monkeypatch):
    """CA-6: Listados de técnico y taller purgan vencidos antes de responder."""
    client = _make_user(sqlite_session, role="client")
    tech = _make_user(sqlite_session, role="technician")
    owner = _make_user(sqlite_session, role="company_admin", name="Dueño Taller")
    org = Organization(name="Taller Centro", owner_id=owner.id, city="Medellín")
    sqlite_session.add(org)
    sqlite_session.commit()
    sqlite_session.refresh(org)
    sqlite_session.add(
        OrganizationMember(
            organization_id=org.id,
            user_id=owner.id,
            org_role=OrgRole.owner.value,
            status=OrgMemberStatus.active.value,
        )
    )
    sqlite_session.commit()

    old_svc = _make_service(sqlite_session, client.id, created_at=datetime.utcnow() - timedelta(hours=6))
    fresh_svc = _make_service(sqlite_session, client.id, created_at=datetime.utcnow() - timedelta(minutes=20))

    monkeypatch.setattr(
        service_service,
        "_to_list_item",
        lambda _session, s: {"id": str(s.id), "status": s.status.value},
    )

    tech_list = _run_async(service_service.list_available_services(sqlite_session, str(tech.id), "technician"))
    assert [item["id"] for item in tech_list["services"]] == [str(fresh_svc.id)]

    # Nuevo servicio vencido para validar también el endpoint del taller
    old_svc_2 = _make_service(sqlite_session, client.id, created_at=datetime.utcnow() - timedelta(hours=5))
    org_res = _run_async(
        get_organization_services(
            current_user={"id": str(owner.id), "role": "company_admin"},
            session=sqlite_session,
        )
    )
    assert [item["id"] for item in org_res["available_services"]] == [str(fresh_svc.id)]

    sqlite_session.refresh(old_svc)
    sqlite_session.refresh(old_svc_2)
    assert old_svc.status == ServiceStatus.cancelled
    assert old_svc_2.status == ServiceStatus.cancelled


def test_accept_service_accept_offer_and_create_quotation_return_410_on_overdue(sqlite_session, monkeypatch):
    """CA-6: Aceptar servicio, aceptar oferta de despacho o cotizar un servicio expirado devuelve 410."""
    client = _make_user(sqlite_session, role="client")
    tech = _make_user(sqlite_session, role="technician")

    monkeypatch.setattr(
        "app.api.courses.get_technician_course_gate_status",
        lambda _session, _uid: {"can_operate": True},
    )

    # 1. accept_service -> 410
    svc_accept = _make_service(
        sqlite_session,
        client.id,
        created_at=datetime.utcnow() - timedelta(hours=5),
    )
    with pytest.raises(HTTPException) as exc_accept:
        _run_async(
            service_service.accept_service(
                session=sqlite_session,
                service_id=str(svc_accept.id),
                technician_id=str(tech.id),
                user_role="technician",
            )
        )
    assert exc_accept.value.status_code == 410
    sqlite_session.refresh(svc_accept)
    assert svc_accept.status == ServiceStatus.cancelled

    # Segunda llamada sobre el servicio ya expirado -> también 410
    with pytest.raises(HTTPException) as exc_accept_retry:
        _run_async(
            service_service.accept_service(
                session=sqlite_session,
                service_id=str(svc_accept.id),
                technician_id=str(tech.id),
                user_role="technician",
            )
        )
    assert exc_accept_retry.value.status_code == 410

    # 2. dispatch_service.accept_offer -> oferta marcada `expired` + 410
    svc_offer = _make_service(
        sqlite_session,
        client.id,
        created_at=datetime.utcnow() - timedelta(hours=6),
    )
    offer = DispatchOffer(
        service_id=svc_offer.id,
        technician_id=tech.id,
        expires_at=datetime.utcnow() + timedelta(minutes=10),
        status=DispatchOfferStatus.offered,
    )
    sqlite_session.add(offer)
    sqlite_session.commit()
    sqlite_session.refresh(offer)

    with pytest.raises(HTTPException) as exc_offer:
        _run_async(
            dispatch_service.accept_offer(
                session=sqlite_session,
                offer_id=str(offer.id),
                technician_id=str(tech.id),
            )
        )
    assert exc_offer.value.status_code == 410
    sqlite_session.refresh(offer)
    sqlite_session.refresh(svc_offer)
    assert offer.status == DispatchOfferStatus.expired
    assert svc_offer.status == ServiceStatus.cancelled

    # 3. quotation_service.create_quotation -> 410
    svc_quote = _make_service(
        sqlite_session,
        client.id,
        created_at=datetime.utcnow() - timedelta(hours=5),
    )
    with pytest.raises(HTTPException) as exc_quote:
        _run_async(
            quotation_service.create_quotation(
                session=sqlite_session,
                service_id=str(svc_quote.id),
                quotation_data=QuotationCreate(amount=210000.0, description="Cotización"),
                technician_id=str(tech.id),
            )
        )
    assert exc_quote.value.status_code == 410
    sqlite_session.refresh(svc_quote)
    assert svc_quote.status == ServiceStatus.cancelled


def test_exact_15_minute_schedule_threshold_boundary(sqlite_session):
    """CA-1 & CA-2: Límite exacto de 15m (`+15m00s` -> 4h vs `+15m01s` -> `sched_utc + 1h`)."""
    client = _make_user(sqlite_session, role="client")
    created_utc = datetime(2026, 11, 22, 12, 0, 0)  # 07:00 COT

    # gps_installation con naive COT (`UTC-5`): 07:15:00 COT == 12:15:00 UTC (+15m00s exactos)
    svc_exact_15m = _make_service(
        sqlite_session,
        client.id,
        service_type=ServiceType.gps_installation,
        created_at=created_utc,
        scheduled_date=datetime(2026, 11, 22, 7, 15, 0),
    )
    # 07:15:01 COT == 12:15:01 UTC (+15m01s -> programado)
    svc_over_15m = _make_service(
        sqlite_session,
        client.id,
        service_type=ServiceType.gps_installation,
        created_at=created_utc,
        scheduled_date=datetime(2026, 11, 22, 7, 15, 1),
    )

    assert compute_service_expires_at(svc_exact_15m) == created_utc + timedelta(hours=4)
    assert compute_service_expires_at(svc_over_15m) == datetime(2026, 11, 22, 13, 15, 1)


def test_approve_quotation_and_accept_counter_offer_return_410_without_charging_credits(sqlite_session):
    """CA-6: `approve_quotation` y `accept_counter_offer` bloquean con 410 y no descuentan créditos."""
    client = _make_user(sqlite_session, role="client")
    tech = _make_user(sqlite_session, role="technician")
    credit = TechnicianCredit(technician_id=tech.id, balance=500000.0, total_recharged=500000.0)
    sqlite_session.add(credit)
    sqlite_session.commit()

    # 1. approve_quotation sobre servicio vencido -> 410 sin descontar créditos
    svc_approve = _make_service(
        sqlite_session,
        client.id,
        status=ServiceStatus.quoted,
        created_at=datetime.utcnow() - timedelta(hours=5),
    )
    q_pending = Quotation(
        service_id=svc_approve.id,
        technician_id=tech.id,
        amount=200000.0,
        description="Cotización vencida",
        status=QuotationStatus.pending,
    )
    sqlite_session.add(q_pending)
    sqlite_session.commit()
    sqlite_session.refresh(q_pending)

    with pytest.raises(HTTPException) as exc_approve:
        _run_async(
            quotation_service.approve_quotation(
                session=sqlite_session,
                quotation_id=str(q_pending.id),
                client_id=str(client.id),
            )
        )
    assert exc_approve.value.status_code == 410
    sqlite_session.refresh(credit)
    sqlite_session.refresh(svc_approve)
    sqlite_session.refresh(q_pending)
    assert credit.balance == 500000.0
    assert svc_approve.status == ServiceStatus.cancelled
    assert svc_approve.technician_id is None
    assert q_pending.status == QuotationStatus.expired

    # 2. accept_counter_offer sobre servicio vencido -> 410
    svc_counter = _make_service(
        sqlite_session,
        client.id,
        status=ServiceStatus.quoted,
        created_at=datetime.utcnow() - timedelta(hours=5),
    )
    q_counter = Quotation(
        service_id=svc_counter.id,
        technician_id=tech.id,
        amount=220000.0,
        counter_amount=195000.0,
        description="Contraoferta vencida",
        status=QuotationStatus.counter_offered,
    )
    sqlite_session.add(q_counter)
    sqlite_session.commit()
    sqlite_session.refresh(q_counter)

    with pytest.raises(HTTPException) as exc_counter:
        _run_async(
            quotation_service.accept_counter_offer(
                session=sqlite_session,
                quotation_id=str(q_counter.id),
                technician_id=str(tech.id),
            )
        )
    assert exc_counter.value.status_code == 410
    sqlite_session.refresh(svc_counter)
    sqlite_session.refresh(q_counter)
    assert svc_counter.status == ServiceStatus.cancelled
    assert q_counter.status == QuotationStatus.expired


def test_schedule_conflict_and_update_service_timezone_consistency(sqlite_session):
    """Regresión TZ: conflicto horario 2h y `update_service` coherentes entre UTC aware y COT naive."""
    client = _make_user(sqlite_session, role="client")
    tech = _make_user(sqlite_session, role="technician")

    # Existente: 10:30 COT naive (= 15:30 UTC), asignado al técnico
    existing_assigned = _make_service(
        sqlite_session,
        client.id,
        status=ServiceStatus.assigned,
        technician_id=tech.id,
        created_at=datetime(2026, 11, 22, 12, 0, 0),
        scheduled_date=datetime(2026, 11, 22, 10, 30, 0),  # 10:30 COT = 15:30 UTC
    )
    assert existing_assigned.scheduled_date == datetime(2026, 11, 22, 10, 30, 0)

    # Objetivo A: 15:00 UTC explícito (10:00 COT) -> dif 30m -> DEBE detectar conflicto 409
    target_overlap = _make_service(
        sqlite_session,
        client.id,
        created_at=datetime(2026, 11, 22, 12, 0, 0),
        scheduled_date=datetime(2026, 11, 22, 15, 0, 0),
        metadata={"scheduled_date_is_utc": True},
    )
    with pytest.raises(HTTPException) as exc_conflict:
        service_service._check_technician_schedule_conflict(
            sqlite_session, str(tech.id), target_overlap
        )
    assert exc_conflict.value.status_code == 409

    # Objetivo B: 15:00 COT naive (20:00 UTC) -> dif 4.5h -> NO debe detectar falso conflicto
    target_no_overlap = _make_service(
        sqlite_session,
        client.id,
        created_at=datetime(2026, 11, 22, 12, 0, 0),
        scheduled_date=datetime(2026, 11, 22, 15, 0, 0),
    )
    service_service._check_technician_schedule_conflict(
        sqlite_session, str(tech.id), target_no_overlap
    )

    # `update_service`: reprogramar con datetime aware normaliza a UTC + `scheduled_date_is_utc=True`,
    # y reprogramar luego con naive COT limpia `scheduled_date_is_utc`.
    cot_tz = timezone(timedelta(hours=-5))
    _run_async(
        service_service.update_service(
            sqlite_session,
            target_no_overlap.id,
            ServiceUpdate(scheduled_date=datetime(2026, 11, 23, 9, 0, 0, tzinfo=cot_tz)),
            str(client.id),
            "client",
        )
    )
    sqlite_session.refresh(target_no_overlap)
    assert target_no_overlap.scheduled_date == datetime(2026, 11, 23, 14, 0, 0)
    assert (target_no_overlap.service_metadata or {}).get("scheduled_date_is_utc") is True

    _run_async(
        service_service.update_service(
            sqlite_session,
            target_no_overlap.id,
            ServiceUpdate(scheduled_date=datetime(2026, 11, 23, 16, 0, 0)),
            str(client.id),
            "client",
        )
    )
    sqlite_session.refresh(target_no_overlap)
    assert target_no_overlap.scheduled_date == datetime(2026, 11, 23, 16, 0, 0)
    assert (target_no_overlap.service_metadata or {}).get("scheduled_date_is_utc") is None
