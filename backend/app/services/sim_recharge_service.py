"""
Cola de recargas SIM y abstracción de proveedor (`ManualAdmin` hoy, `AggregatorAPI` en fase 7).
"""
from abc import ABC, abstractmethod
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import HTTPException
from sqlmodel import Session, select

from app.models.gps import (
    GpsDevice,
    SimCard,
    SimCardStatus,
    SimPlan,
    SimRecharge,
    SimRechargeProviderType,
    SimRechargeStatus,
)


class SimRechargeProvider(ABC):
    """Interfaz desacoplada para procesar recargas manuales o por API de agregador."""

    @abstractmethod
    async def execute_recharge(
        self, sim_card: SimCard, sim_plan: SimPlan, amount_cop: float
    ) -> Dict[str, Any]:
        raise NotImplementedError


class ManualAdminRechargeProvider(SimRechargeProvider):
    """Proveedor inicial sin stock ni integración bancaria: deja la recarga en cola para Admin."""

    async def execute_recharge(
        self, sim_card: SimCard, sim_plan: SimPlan, amount_cop: float
    ) -> Dict[str, Any]:
        return {
            "status": SimRechargeStatus.pending.value,
            "provider": SimRechargeProviderType.manual_admin.value,
            "external_reference": None,
        }


class SimRechargeService:
    """Gestiona la cola operativa 'SIMs por recargar hoy'."""

    def __init__(self) -> None:
        self.provider: SimRechargeProvider = ManualAdminRechargeProvider()

    def enqueue_pending_recharge(
        self,
        session: Session,
        sim_card: SimCard,
        subscription_id: UUID,
        amount_cop: float,
        notes: Optional[str] = None,
    ) -> SimRecharge:
        sim_card.status = SimCardStatus.pending_recharge.value
        session.add(sim_card)

        recharge = SimRecharge(
            sim_card_id=sim_card.id,
            subscription_id=subscription_id,
            amount_cop=amount_cop,
            provider=SimRechargeProviderType.manual_admin.value,
            status=SimRechargeStatus.pending.value,
            notes=notes or "Renovación pagada: recargar paquete de datos",
        )
        session.add(recharge)
        return recharge

    def list_pending_recharges(self, session: Session) -> List[Dict[str, Any]]:
        recharges = session.exec(
            select(SimRecharge)
            .where(SimRecharge.status == SimRechargeStatus.pending.value)
            .order_by(SimRecharge.created_at.asc())
        ).all()

        results: List[Dict[str, Any]] = []
        for rec in recharges:
            sim = session.get(SimCard, rec.sim_card_id)
            plan = session.get(SimPlan, sim.sim_plan_id) if sim else None
            dev = session.exec(
                select(GpsDevice).where(GpsDevice.sim_card_id == rec.sim_card_id)
            ).first()
            results.append(
                {
                    "recharge_id": str(rec.id),
                    "sim_card_id": str(rec.sim_card_id),
                    "phone_number": sim.phone_number if sim else "-",
                    "iccid": sim.iccid if sim else "-",
                    "operator": plan.operator if plan else "-",
                    "package_name": plan.package_name if plan else "-",
                    "amount_cop": rec.amount_cop,
                    "holder_name": sim.holder_name if sim else "-",
                    "holder_document": sim.holder_document if sim else "-",
                    "plate": dev.plate if dev else "-",
                    "created_at": rec.created_at.isoformat(),
                    "notes": rec.notes,
                }
            )
        return results

    def complete_manual_recharge(
        self,
        session: Session,
        recharge_id: UUID,
        admin_user_id: UUID,
        external_reference: Optional[str] = None,
        notes: Optional[str] = None,
    ) -> SimRecharge:
        recharge = session.get(SimRecharge, recharge_id)
        if not recharge:
            raise HTTPException(status_code=404, detail="Orden de recarga SIM no encontrada.")
        if recharge.status == SimRechargeStatus.completed.value:
            return recharge

        now = datetime.utcnow()
        recharge.status = SimRechargeStatus.completed.value
        recharge.completed_by_id = admin_user_id
        recharge.completed_at = now
        if external_reference:
            recharge.external_reference = external_reference
        if notes:
            recharge.notes = notes
        session.add(recharge)

        sim = session.get(SimCard, recharge.sim_card_id)
        if sim:
            plan = session.get(SimPlan, sim.sim_plan_id)
            days = plan.validity_days if plan else 30
            sim.status = SimCardStatus.active.value
            sim.last_recharged_at = now
            sim.next_recharge_due_at = now + timedelta(days=days)
            session.add(sim)

        session.commit()
        session.refresh(recharge)
        return recharge


sim_recharge_service = SimRechargeService()
