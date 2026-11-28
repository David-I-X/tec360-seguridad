"""
Endpoints administrativos para Tec360 GPS:
Resumen tipo Protrack, cola de 'SIMs por recargar hoy', catálogo abierto de SIMs y modelos,
calculadora de margen neto post-Wompi y mantenimiento de vencimientos.
"""
from datetime import datetime, timedelta
import json
from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlmodel import Session, select

from app.core.database import get_session
from app.core.security import require_roles
from app.models.gps import (
    GpsDevice,
    GpsDeviceModel,
    GpsDeviceStatus,
    GpsPlan,
    GpsSubscription,
    GpsSubscriptionStatus,
    SimCard,
    SimCardStatus,
    SimPlan,
    SimRecharge,
    SimRechargeStatus,
)
from app.models.organization import Organization
from app.models.user import User
from app.services.gps_live_cache import gps_live_cache
from app.services.gps_subscription_service import calculate_plan_pricing, gps_subscription_service
from app.services.sim_recharge_service import sim_recharge_service

router = APIRouter(prefix="/admin/gps", tags=["GPS Admin"])


class CompleteRechargeRequest(BaseModel):
    external_reference: Optional[str] = None
    notes: Optional[str] = None


class SimPlanPayload(BaseModel):
    operator: str
    package_name: str
    recharge_cost_cop: float
    validity_days: int = 30
    apn: str
    apn_user: str = ""
    apn_pass: str = ""
    is_active: bool = True


class DeviceModelPayload(BaseModel):
    brand: str
    model: str
    traccar_protocol: str
    port: int
    network_type: str = "4G"
    id_format_rule: str = "full_15"
    default_device_password: str = "123456"
    supports_dns: bool = True
    sms_setup_templates: List[Dict[str, Any]] = []
    cmd_engine_stop_sms: str = "RELAY,1#"
    cmd_engine_resume_sms: str = "RELAY,0#"
    is_generic: bool = False


class UpdatePlanMarginPayload(BaseModel):
    tec360_margin_cop: float
    discount_pct: float = 0.0
    is_active: bool = True


@router.get("/overview")
async def get_admin_gps_overview(
    current_user: dict = Depends(require_roles("admin")),
    session: Session = Depends(get_session),
):
    now = datetime.utcnow()
    devices = session.exec(select(GpsDevice).order_by(GpsDevice.created_at.desc())).all()
    pending_recharges = session.exec(
        select(SimRecharge).where(SimRecharge.status == SimRechargeStatus.pending.value)
    ).all()
    sim_risk_cards = session.exec(
        select(SimCard).where(SimCard.status == SimCardStatus.operator_cancelled_risk.value)
    ).all()
    active_subs = session.exec(
        select(GpsSubscription).where(GpsSubscription.status == GpsSubscriptionStatus.active.value)
    ).all()
    orgs = session.exec(select(Organization).where(Organization.is_active == True)).all()  # noqa: E712

    online_count = 0
    device_rows = []
    for d in devices:
        live = gps_live_cache.get_state(d.traccar_unique_id) or {}
        last_seen = live.get("server_received_at") or d.last_seen_at
        is_online = bool(last_seen and (now - last_seen) <= timedelta(minutes=5))
        if is_online:
            online_count += 1
        owner = session.get(User, d.owner_id) if d.owner_id else None
        installer = session.get(User, d.installer_id)
        sim = session.get(SimCard, d.sim_card_id)
        sim_plan = session.get(SimPlan, sim.sim_plan_id) if sim else None
        latest_sub = session.exec(
            select(GpsSubscription)
            .where(GpsSubscription.device_id == d.id)
            .order_by(GpsSubscription.expires_at.desc())
        ).first()
        device_rows.append(
            {
                "id": str(d.id),
                "plate": d.plate,
                "alias": d.alias,
                "imei_raw": d.imei_raw,
                "traccar_unique_id": d.traccar_unique_id,
                "status": d.status,
                "is_online": is_online,
                "owner_name": owner.full_name if owner else "Sin reclamar",
                "installer_name": installer.full_name if installer else "-",
                "sim_operator": sim_plan.operator if sim_plan else "-",
                "sim_phone": sim.phone_number if sim else "-",
                "expires_at": latest_sub.expires_at.isoformat() if latest_sub else None,
                "last_seen_at": last_seen.isoformat() if last_seen else None,
            }
        )

    mrr_margin = sum(
        s.tec360_margin_cop for s in active_subs if not s.is_first_month
    )

    return {
        "metrics": {
            "total_devices": len(devices),
            "online_now": online_count,
            "active": sum(1 for d in devices if d.status in ("active", "gps_fixed")),
            "grace_period": sum(1 for d in devices if d.status == GpsDeviceStatus.grace_period.value),
            "suspended": sum(1 for d in devices if d.status == GpsDeviceStatus.suspended.value),
            "sim_cancel_risk_45d": len(sim_risk_cards),
            "pending_sim_recharges": len(pending_recharges),
            "active_margin_cop": round(mrr_margin, 2),
        },
        "devices": device_rows,
        "subdistributors": [
            {
                "id": str(o.id),
                "name": o.name,
                "nit": o.nit,
                "city": o.city,
                "devices_count": sum(1 for d in devices if d.organization_id == o.id),
            }
            for o in orgs
        ],
    }


@router.get("/recharges/pending")
async def list_pending_sim_recharges(
    current_user: dict = Depends(require_roles("admin")),
    session: Session = Depends(get_session),
):
    return {"recharges": sim_recharge_service.list_pending_recharges(session)}


@router.post("/recharges/{recharge_id}/complete")
async def complete_sim_recharge(
    recharge_id: UUID,
    data: CompleteRechargeRequest,
    current_user: dict = Depends(require_roles("admin")),
    session: Session = Depends(get_session),
):
    rec = sim_recharge_service.complete_manual_recharge(
        session=session,
        recharge_id=recharge_id,
        admin_user_id=UUID(str(current_user["id"])),
        external_reference=data.external_reference,
        notes=data.notes,
    )
    return {
        "completed": True,
        "recharge_id": str(rec.id),
        "completed_at": rec.completed_at.isoformat() if rec.completed_at else None,
    }


@router.get("/sim-plans")
async def admin_list_sim_plans(
    current_user: dict = Depends(require_roles("admin")),
    session: Session = Depends(get_session),
):
    plans = session.exec(select(SimPlan).order_by(SimPlan.operator.asc())).all()
    return {"sim_plans": plans}


@router.post("/sim-plans")
async def admin_create_sim_plan(
    data: SimPlanPayload,
    current_user: dict = Depends(require_roles("admin")),
    session: Session = Depends(get_session),
):
    plan = SimPlan(**data.model_dump())
    session.add(plan)
    session.commit()
    session.refresh(plan)
    return plan


@router.put("/sim-plans/{plan_id}")
async def admin_update_sim_plan(
    plan_id: UUID,
    data: SimPlanPayload,
    current_user: dict = Depends(require_roles("admin")),
    session: Session = Depends(get_session),
):
    plan = session.get(SimPlan, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Plan SIM no encontrado.")
    for k, v in data.model_dump().items():
        setattr(plan, k, v)
    session.add(plan)
    session.commit()
    session.refresh(plan)
    return plan


@router.get("/device-models")
async def admin_list_device_models(
    current_user: dict = Depends(require_roles("admin")),
    session: Session = Depends(get_session),
):
    models = session.exec(select(GpsDeviceModel).order_by(GpsDeviceModel.port.asc())).all()
    return {"device_models": models}


@router.post("/device-models")
async def admin_create_device_model(
    data: DeviceModelPayload,
    current_user: dict = Depends(require_roles("admin")),
    session: Session = Depends(get_session),
):
    model = GpsDeviceModel(
        brand=data.brand,
        model=data.model,
        traccar_protocol=data.traccar_protocol,
        port=data.port,
        network_type=data.network_type,
        id_format_rule=data.id_format_rule,
        default_device_password=data.default_device_password,
        supports_dns=data.supports_dns,
        sms_setup_templates=json.dumps(data.sms_setup_templates, ensure_ascii=False),
        cmd_engine_stop_sms=data.cmd_engine_stop_sms,
        cmd_engine_resume_sms=data.cmd_engine_resume_sms,
        is_generic=data.is_generic,
    )
    session.add(model)
    session.commit()
    session.refresh(model)
    return model


@router.get("/pricing-calculator")
async def admin_pricing_calculator(
    sim_cost_cop: float = Query(default=7000.0, ge=0.0),
    monthly_margin_cop: float = Query(default=15000.0, ge=0.0),
    vehicle_count: int = Query(default=1, ge=1),
    current_user: dict = Depends(require_roles("admin")),
    session: Session = Depends(get_session),
):
    plans = session.exec(select(GpsPlan).order_by(GpsPlan.months.asc())).all()
    comparisons = [
        calculate_plan_pricing(
            sim_cost_cop=sim_cost_cop,
            months=1,
            tec360_margin_cop=monthly_margin_cop,
            vehicle_count=vehicle_count,
        ),
        calculate_plan_pricing(
            sim_cost_cop=sim_cost_cop,
            months=3,
            tec360_margin_cop=round(monthly_margin_cop * 3 * 0.9, 0),
            vehicle_count=vehicle_count,
        ),
        calculate_plan_pricing(
            sim_cost_cop=sim_cost_cop,
            months=12,
            tec360_margin_cop=round(monthly_margin_cop * 10, 0),
            vehicle_count=vehicle_count,
        ),
    ]
    return {"configured_plans": plans, "wompi_scenarios": comparisons}


@router.put("/plans/{plan_code}")
async def admin_update_gps_plan(
    plan_code: str,
    data: UpdatePlanMarginPayload,
    current_user: dict = Depends(require_roles("admin")),
    session: Session = Depends(get_session),
):
    plan = session.exec(select(GpsPlan).where(GpsPlan.code == plan_code)).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan no encontrado.")
    plan.tec360_margin_cop = data.tec360_margin_cop
    plan.discount_pct = data.discount_pct
    plan.is_active = data.is_active
    session.add(plan)
    session.commit()
    session.refresh(plan)
    return plan


@router.post("/run-maintenance-job")
async def admin_run_maintenance_job(
    current_user: dict = Depends(require_roles("admin")),
    session: Session = Depends(get_session),
):
    return await gps_subscription_service.process_expirations_and_reminders(session)
