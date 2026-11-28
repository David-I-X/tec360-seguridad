"""
Tests TDD para la auditoría del flujo de créditos (Codework).
Verifica:
1. Soporte de `Decimal` en `estimated_price` y `quotation.amount` sin `TypeError` ni fail-open.
2. Bloqueo estricto (HTTP 402) cuando el técnico tiene $0 créditos o saldo insuficiente,
   incluso cuando el servicio fue creado sin `estimated_price` (`None` o `0`).
3. Bloqueo estricto en aceptación directa (`service_service.accept_service`),
   oferta de despacho (`dispatch_service.accept_offer`), creación de cotización
   (`quotation_service.create_quotation`), aprobación de cotización (`approve_quotation`)
   y aceptación de contraoferta (`accept_counter_offer`).
4. Billetera compartida de Taller (`Organization.wallet_balance`) y tope individual
   (`OrganizationMember.credit_quota`) bloquean con HTTP 402 si no alcanzan para la comisión.
"""
from decimal import Decimal
from datetime import datetime, timedelta
from uuid import uuid4
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException

from app.models.credit import TechnicianCredit
from app.models.organization import (
    Organization,
    OrganizationMember,
    OrgRole,
    OrgMemberStatus,
)
from app.models.service import Service, ServiceStatus, ServiceType
from app.models.quotation import Quotation, QuotationStatus
from app.models.dispatch import DispatchOffer, DispatchOfferStatus
from app.schemas.quotation import QuotationCreate
from app.services.credit_service import CreditService
from app.services.service_service import ServiceService
from app.services.dispatch_service import DispatchService
from app.services.quotation_service import QuotationService


def _run_coro(coro):
    try:
        while True:
            coro.send(None)
    except StopIteration as stop:
        return stop.value


class FakeResult:
    def __init__(self, items):
        self._items = items if isinstance(items, list) else ([items] if items is not None else [])

    def first(self):
        return self._items[0] if self._items else None

    def all(self):
        return list(self._items)

    def one(self):
        if not self._items:
            raise RuntimeError("No items")
        return self._items[0]


def test_can_accept_service_with_decimal_amount_and_zero_balance_blocks():
    """
    Root Cause #1 & #2: Cuando `service_amount` es `Decimal('250000.00')` (como devuelve SQLModel),
    `can_accept_service` NO debe lanzar `TypeError: unsupported operand type(s) for *: 'decimal.Decimal' and 'float'`
    y debe retornar `can_accept: False` si el técnico tiene saldo 0.
    """
    cs = CreditService()
    tech_id = uuid4()
    credit = TechnicianCredit(
        technician_id=tech_id,
        balance=0.0,
        total_recharged=0.0,
        total_consumed=0.0,
    )

    session = MagicMock()
    session.exec.side_effect = [
        FakeResult(None),     # get_active_org_membership -> None
        FakeResult(credit),   # get_or_create_credit -> credit
    ]

    res = _run_coro(cs.can_accept_service(session, str(tech_id), Decimal("250000.00")))
    assert res["can_accept"] is False
    assert res["commission"] == 25000.0
    assert res["commission_required"] == 25000.0


def test_can_accept_service_without_estimated_price_blocks_zero_balance_tech():
    """
    Root Cause #2: Si el servicio se creó sin `estimated_price` (`None` o `0`),
    un técnico con saldo $0 NUNCA debe recibir `can_accept=True`.
    """
    cs = CreditService()
    tech_id = uuid4()
    credit = TechnicianCredit(
        technician_id=tech_id,
        balance=0.0,
        total_recharged=0.0,
        total_consumed=0.0,
    )

    session = MagicMock()
    session.exec.side_effect = [
        FakeResult(None),
        FakeResult(credit),
    ]

    res = _run_coro(cs.can_accept_service(session, str(tech_id), 0))
    assert res["can_accept"] is False
    assert res["commission_required"] == 25000.0


def test_can_accept_service_without_estimated_price_blocks_zero_balance_org():
    """
    Root Cause #2 (Talleres): Si un taller tiene `wallet_balance == 0`,
    NO debe poder aceptar un servicio aunque `service_amount` sea 0 o None.
    """
    cs = CreditService()
    tech_id = uuid4()
    org_id = uuid4()
    org = Organization(
        id=org_id,
        name="Taller Sin Saldo",
        nit="900123456-1",
        owner_user_id=uuid4(),
        wallet_balance=0.0,
        is_active=True,
    )
    member = OrganizationMember(
        organization_id=org_id,
        user_id=tech_id,
        org_role=OrgRole.technician.value,
        status=OrgMemberStatus.active.value,
        credit_quota=None,
        quota_used=0.0,
    )

    session = MagicMock()
    session.exec.side_effect = [
        FakeResult((org, member)),
    ]

    res = _run_coro(cs.can_accept_service(session, str(tech_id), None))
    assert res["can_accept"] is False
    assert res["commission_required"] == 25000.0


def test_can_accept_service_org_member_quota_exceeded_blocks():
    """
    Verifica que aunque el Taller tenga saldo suficiente en `wallet_balance`,
    si el técnico superó su `credit_quota` individual, `can_accept_service` retorna False.
    """
    cs = CreditService()
    tech_id = uuid4()
    org_id = uuid4()
    org = Organization(
        id=org_id,
        name="Taller Con Saldo",
        nit="900123456-2",
        owner_user_id=uuid4(),
        wallet_balance=500000.0,
        is_active=True,
    )
    member = OrganizationMember(
        organization_id=org_id,
        user_id=tech_id,
        org_role=OrgRole.technician.value,
        status=OrgMemberStatus.active.value,
        credit_quota=20000.0,
        quota_used=15000.0,  # Solo le quedan $5,000 COP de cupo
    )

    session = MagicMock()
    session.exec.side_effect = [
        FakeResult((org, member)),
    ]

    res = _run_coro(cs.can_accept_service(session, str(tech_id), Decimal("250000.00")))
    assert res["can_accept"] is False
    assert "Cupo individual insuficiente" in res["reason"]


def test_accept_service_with_decimal_estimated_price_does_not_fail_open(monkeypatch):
    """
    Root Cause #1: En `ServiceService.accept_service`, si el servicio tiene
    `estimated_price = Decimal('300000.00')` y el técnico tiene $0 créditos,
    NO debe tragarse el error en `except Exception:` y asignar el servicio;
    debe lanzar HTTPException 402 Payment Required.
    """
    svc_service = ServiceService()
    tech_id = uuid4()
    service_id = uuid4()

    service = Service(
        id=service_id,
        client_id=uuid4(),
        title="Instalación GPS",
        service_type=ServiceType.gps_installation,
        status=ServiceStatus.pending,
        service_address="Calle 10 # 20-30",
        estimated_price=Decimal("300000.00"),
    )

    monkeypatch.setattr(
        "app.api.courses.get_technician_course_gate_status",
        lambda session, uid: {"can_operate": True},
    )

    async def _not_suspended(session, uid):
        return False

    monkeypatch.setattr(
        "app.services.reputation_service.reputation_service.is_suspended",
        _not_suspended,
    )

    credit = TechnicianCredit(
        technician_id=tech_id,
        balance=0.0,
        total_recharged=0.0,
        total_consumed=0.0,
    )

    session = MagicMock()
    # 1. credit_service.get_active_org_membership in accept_service -> None
    # 2. select(Service) with_for_update -> service
    # 3. _check_technician_schedule_conflict -> []
    # 4. credit_service.get_active_org_membership in can_accept_service -> None
    # 5. credit_service.get_or_create_credit -> credit
    session.exec.side_effect = [
        FakeResult(None),
        FakeResult(service),
        FakeResult([]),
        FakeResult(None),
        FakeResult(credit),
    ]

    with pytest.raises(HTTPException) as exc_info:
        _run_coro(
            svc_service.accept_service(
                session=session,
                service_id=str(service_id),
                technician_id=str(tech_id),
                user_role="technician",
            )
        )

    assert exc_info.value.status_code == 402
    assert service.technician_id is None
    assert service.status == ServiceStatus.pending


def test_dispatch_accept_offer_with_decimal_price_or_none_blocks_zero_credits(monkeypatch):
    """
    Root Cause #1 & #2 en `DispatchService.accept_offer`:
    Un técnico con $0 créditos NO puede aceptar una oferta de despacho ni con `Decimal`
    ni con `estimated_price = None`.
    """
    dsp = DispatchService()
    tech_id = uuid4()
    service_id = uuid4()
    offer_id = uuid4()
    wave_id = uuid4()

    offer = DispatchOffer(
        id=offer_id,
        wave_id=wave_id,
        service_id=service_id,
        technician_id=tech_id,
        status=DispatchOfferStatus.offered,
        expires_at=datetime.utcnow() + timedelta(minutes=5),
    )
    service = Service(
        id=service_id,
        client_id=uuid4(),
        title="Cambio de batería",
        service_type=ServiceType.battery_service,
        status=ServiceStatus.pending,
        service_address="Cra 43A # 1-50",
        estimated_price=None,
    )
    credit = TechnicianCredit(
        technician_id=tech_id,
        balance=0.0,
        total_recharged=0.0,
        total_consumed=0.0,
    )

    monkeypatch.setattr(
        "app.api.courses.get_technician_course_gate_status",
        lambda session, uid: {"can_operate": True},
    )

    session = MagicMock()
    # 1. credit_service.get_active_org_membership in accept_offer -> None
    # 2. select(DispatchOffer) -> offer
    # 3. select(Service) with_for_update -> service
    # 4. credit_service.get_active_org_membership in can_accept_service -> None
    # 5. credit_service.get_or_create_credit -> credit
    session.exec.side_effect = [
        FakeResult(None),
        FakeResult(offer),
        FakeResult(service),
        FakeResult(None),
        FakeResult(credit),
    ]

    with pytest.raises(HTTPException) as exc_info:
        _run_coro(
            dsp.accept_offer(
                session=session,
                offer_id=str(offer_id),
                technician_id=str(tech_id),
            )
        )

    assert exc_info.value.status_code == 402
    assert service.technician_id is None


def test_create_quotation_blocks_technician_without_credits(monkeypatch):
    """
    Root Cause #3: Un técnico sin créditos suficientes para cubrir el 12% del monto cotizado
    NO debe poder enviar una cotización (`create_quotation` debe lanzar HTTP 402).
    """
    qs = QuotationService()
    tech_id = uuid4()
    service_id = uuid4()

    service = Service(
        id=service_id,
        client_id=uuid4(),
        title="Instalación de cámara",
        service_type=ServiceType.camera_installation,
        status=ServiceStatus.pending,
        service_address="Av El Poblado",
        estimated_price=None,
    )
    credit = TechnicianCredit(
        technician_id=tech_id,
        balance=5000.0,  # Necesita $36,000 para cotizar $300,000
        total_recharged=20000.0,
        total_consumed=15000.0,
    )

    monkeypatch.setattr(
        "app.api.courses.get_technician_course_gate_status",
        lambda session, uid: {"can_operate": True},
    )

    session = MagicMock()
    session.get.side_effect = [service, None]  # Service, User
    # 1. get_active_org_membership in create_quotation -> None
    # 2. select(Quotation) existing -> None
    # 3. _get_technician_profile -> None
    # 4. get_active_org_membership in can_accept_service -> None
    # 5. get_or_create_credit -> credit
    session.exec.side_effect = [
        FakeResult(None),
        FakeResult(None),
        FakeResult(None),
        FakeResult(None),
        FakeResult(credit),
    ]

    payload = QuotationCreate(
        amount=Decimal("300000.00"),
        description="Instalación completa con cableado oculto y garantía",
        expires_in_hours=48,
    )

    with pytest.raises(HTTPException) as exc_info:
        _run_coro(
            qs.create_quotation(
                session=session,
                service_id=str(service_id),
                technician_id=str(tech_id),
                quotation_data=payload,
            )
        )

    assert exc_info.value.status_code == 402


def test_approve_quotation_with_decimal_amount_blocks_when_tech_lacks_credits():
    """
    Root Cause #1 & #3: Cuando el cliente aprueba una cotización (`quotation.amount = Decimal('400000.00')`)
    y el técnico ya se gastó sus créditos en otro servicio (saldo $0), `approve_quotation`
    NO debe fallar abierto por `Decimal * float` sino lanzar HTTP 402.
    """
    qs = QuotationService()
    client_id = uuid4()
    tech_id = uuid4()
    service_id = uuid4()
    quotation_id = uuid4()

    quotation = Quotation(
        id=quotation_id,
        service_id=service_id,
        technician_id=tech_id,
        amount=Decimal("400000.00"),
        description="Presupuesto completo",
        status=QuotationStatus.pending,
    )
    service = Service(
        id=service_id,
        client_id=client_id,
        title="Instalación GPS",
        service_type=ServiceType.gps_installation,
        status=ServiceStatus.quoted,
        service_address="Calle 80",
    )
    credit = TechnicianCredit(
        technician_id=tech_id,
        balance=0.0,
        total_recharged=0.0,
        total_consumed=0.0,
    )

    session = MagicMock()
    session.get.side_effect = [quotation]
    session.exec.side_effect = [
        FakeResult(service),  # select(Service).with_for_update()
        FakeResult([]),       # _check_technician_schedule_conflict
        FakeResult(None),     # get_active_org_membership
        FakeResult(credit),   # get_or_create_credit
    ]

    with pytest.raises(HTTPException) as exc_info:
        _run_coro(
            qs.approve_quotation(
                session=session,
                quotation_id=str(quotation_id),
                client_id=str(client_id),
            )
        )

    assert exc_info.value.status_code == 402
    assert quotation.status == QuotationStatus.pending


def test_accept_counter_offer_blocks_when_tech_lacks_credits():
    """
    Root Cause #3: Cuando el técnico intenta aceptar una contraoferta del cliente (`counter_amount`)
    sin tener créditos suficientes para cubrir la comisión, debe recibir HTTP 402.
    """
    qs = QuotationService()
    tech_id = uuid4()
    service_id = uuid4()
    quotation_id = uuid4()

    quotation = Quotation(
        id=quotation_id,
        service_id=service_id,
        technician_id=tech_id,
        amount=Decimal("400000.00"),
        counter_amount=Decimal("350000.00"),
        description="Presupuesto completo",
        status=QuotationStatus.counter_offered,
    )
    service = Service(
        id=service_id,
        client_id=uuid4(),
        title="Instalación GPS",
        service_type=ServiceType.gps_installation,
        status=ServiceStatus.quoted,
        service_address="Calle 80",
    )
    credit = TechnicianCredit(
        technician_id=tech_id,
        balance=10000.0,  # Necesita $42,000 para contraoferta de $350,000
        total_recharged=20000.0,
        total_consumed=10000.0,
    )

    session = MagicMock()
    session.get.side_effect = [quotation]
    session.exec.side_effect = [
        FakeResult(service),  # select(Service).with_for_update()
        FakeResult(None),     # get_active_org_membership
        FakeResult(credit),   # get_or_create_credit
    ]

    with pytest.raises(HTTPException) as exc_info:
        _run_coro(
            qs.accept_counter_offer(
                session=session,
                quotation_id=str(quotation_id),
                technician_id=str(tech_id),
            )
        )

    assert exc_info.value.status_code == 402
    assert quotation.status == QuotationStatus.counter_offered
