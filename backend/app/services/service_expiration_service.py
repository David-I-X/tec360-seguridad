"""
Service Expiration Service - Caducidad automática de servicios vencidos.

Reglas de negocio:
- Solo caducan servicios en estados abiertos pre-operación (`pending`, `quoted`, `assigned`).
- Servicios programados (`sched_utc > created_utc + 15m`): caducan en `sched_utc + 1h` de gracia.
- Servicios inmediatos (sin `scheduled_date` o `sched_utc <= created_utc + 15m`): caducan en `created_utc + 4h`.
- Zona horaria: fechas naive estándar (no UTC explícito ni `vehicle_recovery`) se interpretan
  en hora local de Colombia (`UTC-5`) antes de comparar contra UTC.
- Estado terminal reutiliza `ServiceStatus.cancelled` con metadata de expiración y cierra
  cotizaciones abiertas y ofertas de despacho pendientes.
- Penalidad operativa: al expirar un servicio en estado `assigned` (el técnico asignado no
  inició atención dentro de la ventana límite), no se reembolsan créditos operativos descontados.
"""
from datetime import datetime, timedelta, timezone
import logging
from typing import Optional
from uuid import UUID

from sqlalchemy import or_, update
from sqlmodel import Session, select

from app.models.dispatch import DispatchOffer, DispatchOfferStatus
from app.models.notification import NotificationCreate
from app.models.quotation import Quotation, QuotationStatus
from app.models.service import Service, ServiceStatus
from app.services.notification_service import NotificationService

logger = logging.getLogger(__name__)

EXPIRABLE_STATUSES = (
    ServiceStatus.pending,
    ServiceStatus.quoted,
    ServiceStatus.assigned,
)
SCHEDULED_GRACE_PERIOD = timedelta(hours=1)
IMMEDIATE_EXPIRATION_WINDOW = timedelta(hours=4)
FUTURE_SCHEDULE_THRESHOLD = timedelta(minutes=15)
COLOMBIA_UTC_OFFSET = timedelta(hours=-5)

SCHEDULED_EXPIRATION_REASON = (
    "Expirado automáticamente: pasó la fecha y hora programada sin atención"
)
IMMEDIATE_EXPIRATION_REASON = (
    "Expirado automáticamente: superó el tiempo máximo de espera sin atención"
)


def _to_naive_utc(dt: datetime) -> datetime:
    """Normaliza cualquier datetime (aware o naive) a UTC naive."""
    if dt.tzinfo is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


def normalize_scheduled_date_for_storage(
    scheduled_date: Optional[datetime],
    metadata: dict,
) -> Optional[datetime]:
    """
    Normaliza `scheduled_date` antes de persistir:
    - Aware (`tzinfo` presente): convierte a UTC naive y marca `scheduled_date_is_utc = True`.
    - Naive: conserva hora local Colombia (`UTC-5`) y limpia `scheduled_date_is_utc`.
    """
    if scheduled_date is None:
        metadata.pop("scheduled_date_is_utc", None)
        return None
    if scheduled_date.tzinfo is not None:
        metadata["scheduled_date_is_utc"] = True
        return scheduled_date.astimezone(timezone.utc).replace(tzinfo=None)
    metadata.pop("scheduled_date_is_utc", None)
    return scheduled_date


def resolve_scheduled_date_utc(service: Service) -> Optional[datetime]:
    """
    Resuelve `scheduled_date` del servicio a UTC naive.

    - Aware (`tzinfo` presente): se convierte a UTC naive.
    - Naive con `service_metadata['scheduled_date_is_utc'] is True` o `vehicle_recovery`: ya está en UTC.
    - Naive estándar: representa hora local Colombia (`UTC-5`), se suma +5h para obtener UTC.
    """
    sched = service.scheduled_date
    if sched is None:
        return None
    if sched.tzinfo is not None:
        return _to_naive_utc(sched)

    metadata = service.service_metadata or {}
    service_type_val = (
        service.service_type.value
        if hasattr(service.service_type, "value")
        else str(service.service_type)
    )
    if metadata.get("scheduled_date_is_utc") is True or service_type_val == "vehicle_recovery":
        return sched

    return sched - COLOMBIA_UTC_OFFSET


def _compute_expiration_details(service: Service) -> tuple[datetime, bool]:
    """Retorna `(expires_at_utc_naive, is_scheduled)` usando una sola fuente de verdad."""
    created_utc = _to_naive_utc(service.created_at)
    sched_utc = resolve_scheduled_date_utc(service)
    if sched_utc is not None and sched_utc > created_utc + FUTURE_SCHEDULE_THRESHOLD:
        return sched_utc + SCHEDULED_GRACE_PERIOD, True
    return created_utc + IMMEDIATE_EXPIRATION_WINDOW, False


def compute_service_expires_at(service: Service) -> datetime:
    """Calcula la fecha/hora límite (UTC naive) antes de expirar el servicio."""
    return _compute_expiration_details(service)[0]


def is_service_expired(service: Service, now_utc: Optional[datetime] = None) -> bool:
    """Determina si un servicio en estado expirable ya superó su ventana límite."""
    if service.status not in EXPIRABLE_STATUSES:
        return False
    now = _to_naive_utc(now_utc) if now_utc is not None else datetime.utcnow()
    return now >= compute_service_expires_at(service)


def _build_expiration_reason(service: Service) -> str:
    _, is_scheduled = _compute_expiration_details(service)
    return SCHEDULED_EXPIRATION_REASON if is_scheduled else IMMEDIATE_EXPIRATION_REASON


class ServiceExpirationService:
    """Gestiona la caducidad determinista y efectos colaterales de servicios vencidos."""

    async def expire_service(
        self,
        session: Session,
        service: Service,
        now_utc: Optional[datetime] = None,
        notify: bool = True,
    ) -> bool:
        """
        Transiciona atómicamente un servicio expirable a `cancelled` marcándolo como expirado.
        Retorna `True` si esta invocación ganó la transición, `False` si ya no era expirable.
        """
        if service.status not in EXPIRABLE_STATUSES:
            return False

        now = _to_naive_utc(now_utc) if now_utc is not None else datetime.utcnow()
        service_id = service.id
        client_id = service.client_id
        service_title = service.title
        assigned_tech_id = service.technician_id
        previous_status = (
            service.status.value
            if hasattr(service.status, "value")
            else str(service.status)
        )
        reason = _build_expiration_reason(service)

        metadata = dict(service.service_metadata or {})
        metadata["expired"] = True
        metadata["expired_at"] = now.isoformat()
        metadata["expired_from_status"] = previous_status
        metadata["cancellation_reason"] = reason

        # Transición condicional atómica en BD para evitar doble expiración o sobrescribir
        # un servicio recién iniciado (`en_route`) o asignado en paralelo.
        result = session.execute(
            update(Service)
            .where(
                Service.id == service_id,
                Service.status.in_(EXPIRABLE_STATUSES),
            )
            .values(
                status=ServiceStatus.cancelled,
                service_metadata=metadata,
                updated_at=now,
            )
        )
        if (result.rowcount or 0) == 0:
            session.rollback()
            return False

        # Confirmar Service primero para evitar deadlock ABBA con `dispatch_service.accept_offer`
        # (que bloquea `DispatchOffer` antes que `Service`).
        session.commit()

        open_quotations = session.exec(
            select(Quotation).where(
                Quotation.service_id == service_id,
                Quotation.status.in_([QuotationStatus.pending, QuotationStatus.counter_offered]),
            )
        ).all()
        for quotation in open_quotations:
            quotation.status = QuotationStatus.expired
            quotation.client_response = reason
            quotation.updated_at = now
            session.add(quotation)

        open_offers = session.exec(
            select(DispatchOffer).where(
                DispatchOffer.service_id == service_id,
                DispatchOffer.status == DispatchOfferStatus.offered,
            )
        ).all()
        for offer in open_offers:
            offer.status = DispatchOfferStatus.expired
            offer.responded_at = now
            offer.updated_at = now
            session.add(offer)

        if open_quotations or open_offers:
            session.commit()

        session.refresh(service)

        if notify:
            await self._send_expiration_notifications(
                session=session,
                service_id=service_id,
                client_id=client_id,
                service_title=service_title,
                previous_status=previous_status,
                assigned_tech_id=assigned_tech_id,
            )

        return True

    async def _send_expiration_notifications(
        self,
        session: Session,
        service_id: UUID,
        client_id: UUID,
        service_title: str,
        previous_status: str,
        assigned_tech_id: Optional[UUID],
    ) -> None:
        """Envía notificaciones aislando errores y usando escalares para evitar lazy-loads post-rollback."""
        try:
            await NotificationService.create_notification(
                session,
                NotificationCreate(
                    user_id=client_id,
                    title="Servicio expirado",
                    message=(
                        f"Tu solicitud '{service_title}' expiró automáticamente al superar "
                        "la fecha y hora límite sin inicio de atención. Puedes crear un nuevo servicio."
                    ),
                    notification_type="service",
                    service_id=service_id,
                ),
            )
        except Exception as exc:
            session.rollback()
            logger.warning(f"No se pudo notificar expiración al cliente ({service_id}): {exc}")

        if previous_status == ServiceStatus.assigned.value and assigned_tech_id is not None:
            try:
                await NotificationService.create_notification(
                    session,
                    NotificationCreate(
                        user_id=assigned_tech_id,
                        title="Servicio asignado expirado",
                        message=(
                            f"El servicio asignado '{service_title}' expiró porque superó "
                            "su fecha y hora límite sin ser iniciado."
                        ),
                        notification_type="service",
                        service_id=service_id,
                    ),
                )
            except Exception as exc:
                session.rollback()
                logger.warning(
                    f"No se pudo notificar expiración al técnico ({service_id}): {exc}"
                )

    async def expire_if_overdue(
        self,
        session: Session,
        service: Service,
        now_utc: Optional[datetime] = None,
        notify: bool = True,
    ) -> bool:
        """Verifica bajo demanda un servicio puntual y lo expira si venció."""
        if not is_service_expired(service, now_utc=now_utc):
            return False
        return await self.expire_service(
            session=session,
            service=service,
            now_utc=now_utc,
            notify=notify,
        )

    async def ensure_not_expired(
        self,
        session: Session,
        service: Service,
        now_utc: Optional[datetime] = None,
        notify: bool = True,
    ) -> bool:
        """
        Verifica y persiste expiración si corresponde; retorna `True` si el servicio
        se encuentra expirado (recién transicionado o previamente expirado).
        """
        if await self.expire_if_overdue(session, service, now_utc=now_utc, notify=notify):
            return True
        return service.status == ServiceStatus.cancelled and bool(
            (service.service_metadata or {}).get("expired")
        )

    async def expire_overdue_services(
        self,
        session: Session,
        now_utc: Optional[datetime] = None,
        notify: bool = True,
        statuses: tuple[ServiceStatus, ...] = EXPIRABLE_STATUSES,
    ) -> int:
        """Barre y expira servicios abiertos vencidos sin provocar recargas N+1 tras commits."""
        now = _to_naive_utc(now_utc) if now_utc is not None else datetime.utcnow()
        cutoff_immediate = now - IMMEDIATE_EXPIRATION_WINDOW

        candidates = session.exec(
            select(Service).where(
                Service.status.in_(statuses),
                or_(
                    Service.created_at <= cutoff_immediate,
                    Service.scheduled_date.is_not(None),
                ),
            )
        ).all()

        overdue_ids = [
            service.id
            for service in candidates
            if is_service_expired(service, now_utc=now)
        ]

        expired_count = 0
        for svc_id in overdue_ids:
            svc = session.get(Service, svc_id)
            if not svc:
                continue
            try:
                changed = await self.expire_service(
                    session=session,
                    service=svc,
                    now_utc=now,
                    notify=notify,
                )
                if changed:
                    expired_count += 1
            except Exception as exc:
                session.rollback()
                logger.exception(f"Error expirando servicio {svc_id}: {exc}")

        return expired_count


service_expiration_service = ServiceExpirationService()
