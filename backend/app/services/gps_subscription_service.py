"""
Gestión de suscripciones GPS, calculadora de margen neto Wompi, días de gracia (5d),
alerta de cancelación de SIM (45d) y bonos por clientes propios del técnico.
"""
from datetime import datetime, timedelta
import logging
from typing import Any, Dict, List
from uuid import UUID, uuid4

from fastapi import HTTPException
from sqlmodel import Session, select

from app.core.config import settings
from app.models.credit import (
    COMMISSION_RATE,
    CreditTransaction,
    CreditTransactionType,
)
from app.models.gps import (
    GpsDevice,
    GpsDeviceStatus,
    GpsPlan,
    GpsSubscription,
    GpsSubscriptionStatus,
    SimCard,
    SimCardStatus,
    SimPlan,
)
from app.models.notification import NotificationCreate
from app.services.credit_service import credit_service
from app.services.notification_service import NotificationService
from app.services.sim_recharge_service import sim_recharge_service
from app.services.traccar_service import traccar_service

logger = logging.getLogger(__name__)


def calculate_plan_pricing(
    sim_cost_cop: float,
    months: int,
    tec360_margin_cop: float,
    vehicle_count: int = 1,
) -> Dict[str, Any]:
    """
    Calcula precio final protegiendo el margen neto contra la comisión fija + variable de Wompi.
    Incluye desglose para pagos individuales o carrito multi-vehículo.
    """
    vehicles = max(1, int(vehicle_count))
    total_sim_cost = round(float(sim_cost_cop) * months * vehicles, 2)
    total_margin = round(float(tec360_margin_cop) * vehicles, 2)
    base_price = round(total_sim_cost + total_margin, 2)

    fixed_fee = float(settings.WOMPI_FIXED_FEE_COP)
    var_rate = float(settings.WOMPI_VARIABLE_RATE)

    wompi_fee_on_base = round(fixed_fee + (base_price * var_rate), 2)
    net_margin_absorbing_fee = round(total_margin - wompi_fee_on_base, 2)
    suggested_gross_to_protect_margin = round((base_price + fixed_fee) / max(0.5, 1.0 - var_rate), 0)

    return {
        "months": months,
        "vehicle_count": vehicles,
        "sim_cost_total_cop": total_sim_cost,
        "tec360_margin_target_cop": total_margin,
        "base_price_cop": base_price,
        "wompi_fee_cop": wompi_fee_on_base,
        "wompi_fee_per_vehicle_cop": round(wompi_fee_on_base / vehicles, 2),
        "net_margin_if_absorbed_cop": net_margin_absorbing_fee,
        "suggested_gross_cop": suggested_gross_to_protect_margin,
        "per_vehicle_base_cop": round(base_price / vehicles, 2),
    }


def get_tech_commission_rate(session: Session, technician_id: UUID) -> float:
    """
    Técnicos que mantengan >= 20 GPS activos en su cartera reciben tarifa Pro del 8%
    en servicios del marketplace (en lugar del 10%).
    """
    active_count = len(
        session.exec(
            select(GpsDevice).where(
                GpsDevice.installer_id == technician_id,
                GpsDevice.status.in_(
                    [GpsDeviceStatus.active.value, GpsDeviceStatus.gps_fixed.value, GpsDeviceStatus.grace_period.value]
                ),
            )
        ).all()
    )
    if active_count >= settings.GPS_PRO_TECH_MIN_ACTIVE_DEVICES:
        return float(settings.GPS_PRO_TECH_COMMISSION_RATE)
    return float(COMMISSION_RATE)


class GpsSubscriptionService:
    """Ciclo de facturación, renovaciones y vencimientos de Tec360 GPS."""

    def create_renewal_checkout(
        self,
        session: Session,
        user_id: UUID,
        device_ids: List[UUID],
        plan_code: str,
    ) -> Dict[str, Any]:
        if not device_ids:
            raise HTTPException(status_code=400, detail="Debes seleccionar al menos un vehículo.")

        plan = session.exec(
            select(GpsPlan).where(GpsPlan.code == plan_code, GpsPlan.is_active == True)  # noqa: E712
        ).first()
        if not plan:
            raise HTTPException(status_code=404, detail="Plan de suscripción no encontrado.")

        devices = session.exec(
            select(GpsDevice).where(
                GpsDevice.id.in_(device_ids),
                GpsDevice.owner_id == user_id,
            )
        ).all()
        if len(devices) != len(set(device_ids)):
            raise HTTPException(
                status_code=403,
                detail="Uno o más vehículos no pertenecen a tu cuenta.",
            )

        payment_ref = f"GPS-REN-{uuid4().hex[:12].upper()}"
        now = datetime.utcnow()
        total_sim = 0.0
        total_margin = 0.0
        created_subs: List[GpsSubscription] = []

        for dev in devices:
            sim = session.get(SimCard, dev.sim_card_id)
            sim_plan = session.get(SimPlan, sim.sim_plan_id) if sim else None
            sim_monthly_cost = sim_plan.recharge_cost_cop if sim_plan else 7000.0

            # Tomar fecha vigente si aún no vence para no hacer perder días al cliente
            latest_sub = session.exec(
                select(GpsSubscription)
                .where(GpsSubscription.device_id == dev.id)
                .order_by(GpsSubscription.expires_at.desc())
            ).first()
            base_start = now
            if latest_sub and latest_sub.expires_at > now:
                base_start = latest_sub.expires_at

            new_expires = base_start + timedelta(days=30 * plan.months)
            new_grace = new_expires + timedelta(days=settings.GPS_GRACE_DAYS)

            sim_cost = round(sim_monthly_cost * plan.months, 2)
            margin_cost = round(plan.tec360_margin_cop, 2)
            sub_total = round(sim_cost + margin_cost, 2)
            total_sim += sim_cost
            total_margin += margin_cost

            sub = GpsSubscription(
                device_id=dev.id,
                plan_id=plan.id,
                is_first_month=False,
                sim_cost_cop=sim_cost,
                tec360_margin_cop=margin_cost,
                wompi_fee_estimate_cop=round(
                    (settings.WOMPI_FIXED_FEE_COP / len(devices)) + (sub_total * settings.WOMPI_VARIABLE_RATE),
                    2,
                ),
                total_cop=sub_total,
                starts_at=base_start,
                expires_at=new_expires,
                grace_ends_at=new_grace,
                status="pending_payment",
                payment_reference=payment_ref,
            )
            session.add(sub)
            created_subs.append(sub)

        session.commit()
        grand_total = round(total_sim + total_margin, 2)
        wompi_fee = round(settings.WOMPI_FIXED_FEE_COP + (grand_total * settings.WOMPI_VARIABLE_RATE), 2)

        return {
            "payment_reference": payment_ref,
            "plan_code": plan.code,
            "plan_name": plan.name,
            "vehicle_count": len(devices),
            "sim_cost_total_cop": total_sim,
            "tec360_margin_total_cop": total_margin,
            "wompi_fee_estimate_cop": wompi_fee,
            "amount_cop": grand_total,
            "amount_in_cents": int(grand_total * 100),
            "currency": "COP",
            "wompi_public_key": settings.WOMPI_PUBLIC_KEY,
        }

    async def confirm_renewal_payment(
        self,
        session: Session,
        payment_reference: str,
        external_tx_id: str = "",
    ) -> List[GpsSubscription]:
        subs = session.exec(
            select(GpsSubscription).where(GpsSubscription.payment_reference == payment_reference)
        ).all()
        if not subs:
            raise HTTPException(status_code=404, detail="Referencia de renovación GPS no encontrada.")

        confirmed: List[GpsSubscription] = []
        for sub in subs:
            if sub.status == GpsSubscriptionStatus.active.value:
                confirmed.append(sub)
                continue

            sub.status = GpsSubscriptionStatus.active.value
            session.add(sub)

            dev = session.get(GpsDevice, sub.device_id)
            if dev:
                dev.status = GpsDeviceStatus.active.value
                dev.suspended_at = None
                dev.updated_at = datetime.utcnow()

                # Reactivar equipo en Traccar
                await traccar_service.set_device_disabled(
                    traccar_device_id=dev.traccar_device_id,
                    unique_id=dev.traccar_unique_id,
                    name=f"{dev.plate} - {dev.alias}",
                    disabled=False,
                )

                # Encolar recarga SIM pendiente en Admin ("SIMs por recargar hoy")
                sim = session.get(SimCard, dev.sim_card_id)
                if sim:
                    sim_recharge_service.enqueue_pending_recharge(
                        session=session,
                        sim_card=sim,
                        subscription_id=sub.id,
                        amount_cop=sub.sim_cost_cop,
                        notes=f"Renovación {dev.plate} ref {payment_reference}",
                    )

                # Bono único en créditos para el técnico si trajo cliente propio (Camino B) y es su 1ra renovación
                if dev.service_id is None and not dev.referral_bonus_paid:
                    bonus_amount = float(settings.GPS_TECH_REFERRAL_BONUS_COP)
                    if bonus_amount > 0:
                        credit = await credit_service.get_or_create_credit(
                            session, str(dev.installer_id), grant_welcome_bonus=False
                        )
                        credit.balance = round(credit.balance + bonus_amount, 2)
                        credit.total_recharged = round(credit.total_recharged + bonus_amount, 2)
                        credit.updated_at = datetime.utcnow()
                        session.add(credit)
                        session.add(
                            CreditTransaction(
                                technician_id=dev.installer_id,
                                transaction_type=CreditTransactionType.bonus,
                                amount=bonus_amount,
                                balance_after=credit.balance,
                                description=f"Bono GPS cliente propio ({dev.plate}) — Mes 2 pagado",
                                external_reference=f"GPS-BONUS-{str(dev.id)[:8]}",
                            )
                        )
                        dev.referral_bonus_paid = True

                session.add(dev)
            confirmed.append(sub)

        session.commit()
        return confirmed

    async def process_expirations_and_reminders(self, session: Session) -> Dict[str, int]:
        """
        Ejecuta mantenimiento diario/horario:
        - Recordatorios 7, 3 y 1 días antes
        - Entrada a período de gracia (5 días)
        - Suspensión automática al vencer gracia (`disabled=True` en Traccar)
        - Alerta de riesgo de cancelación de SIM por operador al día 45 de suspensión
        """
        now = datetime.utcnow()
        counts = {"reminders": 0, "entered_grace": 0, "suspended": 0, "sim_risk_alerts": 0}

        active_subs = session.exec(
            select(GpsSubscription).where(
                GpsSubscription.status.in_(
                    [GpsSubscriptionStatus.active.value, GpsSubscriptionStatus.grace_period.value]
                )
            )
        ).all()

        for sub in active_subs:
            dev = session.get(GpsDevice, sub.device_id)
            if not dev:
                continue

            days_left = (sub.expires_at - now).days

            # Recordatorios previos (7d, 3d, 1d)
            if sub.status == GpsSubscriptionStatus.active.value and dev.owner_id:
                reminder_msg = None
                if 5 < days_left <= 7 and not sub.reminder_7d_sent:
                    sub.reminder_7d_sent = True
                    reminder_msg = f"Tu plan GPS de {dev.plate} vence en 7 días. Renueva para evitar corte de datos."
                elif 1 < days_left <= 3 and not sub.reminder_3d_sent:
                    sub.reminder_3d_sent = True
                    reminder_msg = f"Tu plan GPS de {dev.plate} vence en 3 días."
                elif 0 <= days_left <= 1 and not sub.reminder_1d_sent:
                    sub.reminder_1d_sent = True
                    reminder_msg = f"Último día de vigencia de tu GPS ({dev.plate}). Renueva hoy."

                if reminder_msg:
                    counts["reminders"] += 1
                    try:
                        await NotificationService.create_notification(
                            session=session,
                            data=NotificationCreate(
                                user_id=dev.owner_id,
                                title="Renovación Tec360 GPS",
                                message=reminder_msg,
                                notification_type="gps_subscription",
                            ),
                        )
                    except Exception:
                        pass

            # Venció -> pasar a 5 días de gracia
            if sub.status == GpsSubscriptionStatus.active.value and now >= sub.expires_at and now < sub.grace_ends_at:
                sub.status = GpsSubscriptionStatus.grace_period.value
                dev.status = GpsDeviceStatus.grace_period.value
                dev.updated_at = now
                session.add(sub)
                session.add(dev)
                counts["entered_grace"] += 1

            # Venció el período de gracia (día 6) -> suspender equipo en Traccar
            elif now >= sub.grace_ends_at:
                sub.status = GpsSubscriptionStatus.expired.value
                dev.status = GpsDeviceStatus.suspended.value
                if not dev.suspended_at:
                    dev.suspended_at = now
                dev.updated_at = now

                sim = session.get(SimCard, dev.sim_card_id)
                if sim and sim.status != SimCardStatus.operator_cancelled_risk.value:
                    sim.status = SimCardStatus.suspended.value
                    session.add(sim)

                await traccar_service.set_device_disabled(
                    traccar_device_id=dev.traccar_device_id,
                    unique_id=dev.traccar_unique_id,
                    name=f"{dev.plate} - {dev.alias}",
                    disabled=True,
                )
                session.add(sub)
                session.add(dev)
                counts["suspended"] += 1

        # Revisar riesgo de cancelación de SIM (45 días suspendido)
        risk_cutoff = now - timedelta(days=settings.GPS_SIM_CANCEL_RISK_DAYS)
        suspended_devs = session.exec(
            select(GpsDevice).where(
                GpsDevice.status == GpsDeviceStatus.suspended.value,
                GpsDevice.suspended_at.is_not(None),
                GpsDevice.suspended_at <= risk_cutoff,
            )
        ).all()

        for dev in suspended_devs:
            sim = session.get(SimCard, dev.sim_card_id)
            if sim and sim.status != SimCardStatus.operator_cancelled_risk.value:
                sim.status = SimCardStatus.operator_cancelled_risk.value
                session.add(sim)
                counts["sim_risk_alerts"] += 1
                if dev.owner_id:
                    try:
                        await NotificationService.create_notification(
                            session=session,
                            data=NotificationCreate(
                                user_id=dev.owner_id,
                                title=f"⚠️ Tu SIM GPS ({dev.plate}) está por cancelarse",
                                message=(
                                    "Llevas 45 días sin recarga. El operador cancelará definitivamente el número "
                                    "en ~15 días; renueva hoy para evitar visita técnica."
                                ),
                                notification_type="gps_subscription",
                            ),
                        )
                    except Exception:
                        pass

        session.commit()
        return counts


gps_subscription_service = GpsSubscriptionService()
