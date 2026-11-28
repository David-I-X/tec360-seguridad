"""
Endpoints GPS para Clientes — Tec360 GPS.
Monitor en vivo, recorrido simplificado, corte de motor híbrido (GPRS + fallback SMS),
Modo Robo / Reacción Tec360, reclamación, traspaso y renovaciones Wompi.
"""
from datetime import datetime, timedelta
import secrets
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel
from sqlmodel import Session, select

from app.core.config import settings
from app.core.database import get_session
from app.core.rate_limit import limiter
from app.core.security import get_current_user
from app.models.gps import (
    GpsCommandLog,
    GpsDevice,
    GpsDeviceModel,
    GpsDeviceStatus,
    GpsPlan,
    GpsSubscription,
    SimCard,
    SimPlan,
)
from app.models.user import User
from app.services.gps_install_service import gps_install_service, render_device_sms
from app.services.gps_live_cache import gps_live_cache
from app.services.gps_subscription_service import calculate_plan_pricing, gps_subscription_service
from app.services.traccar_service import traccar_service

router = APIRouter(prefix="/gps", tags=["GPS Cliente"])


class EngineCommandRequest(BaseModel):
    action: str  # "stop" | "resume"


class ClaimDeviceRequest(BaseModel):
    claim_code: str


class TransferDeviceRequest(BaseModel):
    new_owner_phone: str
    new_holder_name: str
    new_holder_document: str


class RenewalCheckoutRequest(BaseModel):
    device_ids: List[UUID]
    plan_code: str = "monthly"


class ConfirmRenewalRequest(BaseModel):
    payment_reference: str
    external_tx_id: str = ""


def _serialize_device_for_client(session: Session, dev: GpsDevice) -> dict:
    now = datetime.utcnow()
    live = gps_live_cache.get_state(dev.traccar_unique_id) or {}
    last_seen = live.get("server_received_at") or dev.last_seen_at
    is_online = bool(last_seen and (now - last_seen) <= timedelta(minutes=5))

    model = session.get(GpsDeviceModel, dev.model_id)
    sim = session.get(SimCard, dev.sim_card_id)
    sim_plan = session.get(SimPlan, sim.sim_plan_id) if sim else None
    installer = session.get(User, dev.installer_id)

    latest_sub = session.exec(
        select(GpsSubscription)
        .where(GpsSubscription.device_id == dev.id)
        .order_by(GpsSubscription.expires_at.desc())
    ).first()

    days_left = (latest_sub.expires_at - now).days if latest_sub else 0

    return {
        "id": str(dev.id),
        "plate": dev.plate,
        "alias": dev.alias,
        "vehicle_type": dev.vehicle_type,
        "imei_raw": dev.imei_raw,
        "status": dev.status,
        "is_online": is_online,
        "model_name": f"{model.brand} {model.model}" if model else "GPS",
        "network_type": model.network_type if model else "4G",
        "sim_operator": sim_plan.operator if sim_plan else "-",
        "sim_phone": sim.phone_number if sim else None,
        "sim_monthly_cost_cop": sim_plan.recharge_cost_cop if sim_plan else 7000.0,
        "telemetry": {
            "lat": live.get("lat") if live.get("lat") is not None else dev.last_lat,
            "lng": live.get("lng") if live.get("lng") is not None else dev.last_lng,
            "speed_kmh": live.get("speed_kmh", dev.last_speed_kmh),
            "course": live.get("course", dev.last_course),
            "ignition": live.get("ignition", dev.ignition),
            "engine_blocked": live.get("engine_blocked", dev.engine_blocked),
            "battery_level": live.get("battery_level", dev.battery_level),
            "power_voltage": live.get("power_voltage", dev.power_voltage),
            "gsm_signal": live.get("gsm_signal", dev.gsm_signal),
            "power_cut_alert": live.get("power_cut_alert", dev.power_cut_alert),
            "last_seen_at": last_seen.isoformat() if last_seen else None,
        },
        "subscription": {
            "id": str(latest_sub.id) if latest_sub else None,
            "status": latest_sub.status if latest_sub else "none",
            "is_first_month": latest_sub.is_first_month if latest_sub else False,
            "expires_at": latest_sub.expires_at.isoformat() if latest_sub else None,
            "grace_ends_at": latest_sub.grace_ends_at.isoformat() if latest_sub else None,
            "days_remaining": days_left,
        },
        "head_technician": {
            "id": str(installer.id) if installer else None,
            "full_name": installer.full_name if installer else "Técnico Tec360",
            "phone": installer.phone if installer else None,
        },
        "emergency_share_token": (
            dev.emergency_share_token
            if dev.emergency_share_expires_at and dev.emergency_share_expires_at > now
            else None
        ),
    }


def _get_owned_device(session: Session, device_id: UUID, current_user: dict) -> GpsDevice:
    dev = session.get(GpsDevice, device_id)
    if not dev:
        raise HTTPException(status_code=404, detail="Vehículo GPS no encontrado.")
    if current_user.get("role") != "admin" and str(dev.owner_id) != str(current_user["id"]):
        raise HTTPException(status_code=403, detail="No tienes acceso a este vehículo.")
    return dev


@router.get("/my-devices")
async def get_my_gps_devices(
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    owner_uuid = UUID(str(current_user["id"]))
    devices = session.exec(
        select(GpsDevice)
        .where(GpsDevice.owner_id == owner_uuid)
        .order_by(GpsDevice.created_at.desc())
    ).all()
    return {"devices": [_serialize_device_for_client(session, d) for d in devices]}


@router.get("/devices/{device_id}")
async def get_device_detail(
    device_id: UUID,
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    dev = _get_owned_device(session, device_id, current_user)
    return _serialize_device_for_client(session, dev)


@router.get("/devices/{device_id}/playback")
async def get_device_playback(
    device_id: UUID,
    from_iso: Optional[str] = Query(default=None),
    to_iso: Optional[str] = Query(default=None),
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    dev = _get_owned_device(session, device_id, current_user)
    if dev.status in (GpsDeviceStatus.suspended.value, GpsDeviceStatus.sim_expired.value):
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Tu suscripción está suspendida. Renueva para consultar el historial.",
        )

    now = datetime.utcnow()
    to_dt = datetime.fromisoformat(to_iso.replace("Z", "")) if to_iso else now
    from_dt = datetime.fromisoformat(from_iso.replace("Z", "")) if from_iso else (to_dt - timedelta(hours=24))

    points = await traccar_service.get_positions(dev.traccar_device_id, from_dt, to_dt, max_points=500)
    trips = await traccar_service.get_trips(dev.traccar_device_id, from_dt, to_dt)
    stops = await traccar_service.get_stops(dev.traccar_device_id, from_dt, to_dt)

    return {
        "device_id": str(dev.id),
        "plate": dev.plate,
        "from": from_dt.isoformat(),
        "to": to_dt.isoformat(),
        "points_count": len(points),
        "points": points,
        "trips": trips,
        "stops": stops,
    }


@router.post("/devices/{device_id}/command")
async def send_engine_command(
    device_id: UUID,
    data: EngineCommandRequest,
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """
    Corte/Restauración de motor híbrido:
    1) Intenta comando instantáneo por datos (Traccar GPRS).
    2) Si el equipo no responde o no tiene datos, entrega la sintaxis SMS exacta como respaldo.
    """
    if data.action not in ("stop", "resume"):
        raise HTTPException(status_code=400, detail="Acción inválida. Usa 'stop' o 'resume'.")

    dev = _get_owned_device(session, device_id, current_user)
    if dev.status in (GpsDeviceStatus.suspended.value, GpsDeviceStatus.sim_expired.value):
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Suscripción suspendida. Renueva para operar el vehículo.",
        )

    model = session.get(GpsDeviceModel, dev.model_id)
    sim = session.get(SimCard, dev.sim_card_id)

    traccar_cmd_type = (
        (model.traccar_stop_type if model else "engineStop")
        if data.action == "stop"
        else (model.traccar_resume_type if model else "engineResume")
    )
    sms_template = (
        (model.cmd_engine_stop_sms if model else "RELAY,1#")
        if data.action == "stop"
        else (model.cmd_engine_resume_sms if model else "RELAY,0#")
    )
    sms_body = render_device_sms(sms_template, dev.device_password, dev.traccar_unique_id)

    now = datetime.utcnow()
    last_seen = (gps_live_cache.get_state(dev.traccar_unique_id) or {}).get("server_received_at") or dev.last_seen_at
    recently_online = bool(last_seen and (now - last_seen) <= timedelta(seconds=60))

    gprs_result = await traccar_service.send_command(dev.traccar_device_id, traccar_cmd_type)
    gprs_ok = bool(gprs_result.get("ok"))

    if gprs_ok:
        dev.engine_blocked = data.action == "stop"
        dev.updated_at = now
        session.add(dev)

    log = GpsCommandLog(
        device_id=dev.id,
        user_id=UUID(str(current_user["id"])),
        command_type=traccar_cmd_type,
        channel="gprs" if gprs_ok else "sms_fallback",
        payload_sent=traccar_cmd_type if gprs_ok else sms_body,
        status="sent" if gprs_ok else "fallback_sms_ready",
    )
    session.add(log)
    session.commit()

    return {
        "action": data.action,
        "gprs_sent": gprs_ok,
        "recently_online": recently_online,
        "engine_blocked": dev.engine_blocked,
        "sms_fallback": {
            "recommended": not gprs_ok or not recently_online,
            "phone_number": sim.phone_number if sim else None,
            "sms_body": sms_body,
            "reason": (
                "Comando enviado por datos; si el vehículo está en sótano o sin 4G, envía este SMS directo."
                if gprs_ok
                else "El equipo no respondió por datos. Envía este SMS directo a la SIM del vehículo."
            ),
        },
    }


@router.post("/devices/{device_id}/emergency")
async def activate_emergency_robbery_mode(
    device_id: UUID,
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """
    Botón 'Modo Robo + Reacción Tec360': genera enlace público en vivo (24h)
    para Policía/Reacción con coordenadas actuales listas para despachar recuperación.
    """
    dev = _get_owned_device(session, device_id, current_user)
    now = datetime.utcnow()
    token = secrets.token_urlsafe(16)
    dev.emergency_share_token = token
    dev.emergency_share_expires_at = now + timedelta(hours=24)
    dev.updated_at = now
    session.add(dev)
    session.commit()

    live = gps_live_cache.get_state(dev.traccar_unique_id) or {}
    lat = live.get("lat") if live.get("lat") is not None else dev.last_lat
    lng = live.get("lng") if live.get("lng") is not None else dev.last_lng

    return {
        "device_id": str(dev.id),
        "plate": dev.plate,
        "share_token": token,
        "share_path": f"/gps/emergencia/{token}",
        "expires_at": dev.emergency_share_expires_at.isoformat(),
        "current_location": {"lat": lat, "lng": lng},
        "recovery_prefill": {
            "service_type": "vehicle_recovery",
            "vehicle_plate": dev.plate,
            "vehicle_type": dev.vehicle_type,
            "lat": lat,
            "lng": lng,
        },
    }


@router.get("/emergency/{share_token}")
async def view_public_emergency_share(
    share_token: str,
    session: Session = Depends(get_session),
):
    """Enlace temporal en vivo para Policía / Equipo de Reacción (sin requerir login)."""
    dev = session.exec(
        select(GpsDevice).where(GpsDevice.emergency_share_token == share_token)
    ).first()
    if not dev or not dev.emergency_share_expires_at or dev.emergency_share_expires_at < datetime.utcnow():
        raise HTTPException(status_code=404, detail="Enlace de emergencia expirado o inválido.")

    live = gps_live_cache.get_state(dev.traccar_unique_id) or {}
    last_seen = live.get("server_received_at") or dev.last_seen_at
    return {
        "plate": dev.plate,
        "alias": dev.alias,
        "vehicle_type": dev.vehicle_type,
        "lat": live.get("lat") if live.get("lat") is not None else dev.last_lat,
        "lng": live.get("lng") if live.get("lng") is not None else dev.last_lng,
        "speed_kmh": live.get("speed_kmh", dev.last_speed_kmh),
        "course": live.get("course", dev.last_course),
        "ignition": live.get("ignition", dev.ignition),
        "engine_blocked": live.get("engine_blocked", dev.engine_blocked),
        "last_seen_at": last_seen.isoformat() if last_seen else None,
        "expires_at": dev.emergency_share_expires_at.isoformat(),
    }


@router.post("/claim")
@limiter.limit("5/minute")
async def claim_gps_device(
    request: Request,
    data: ClaimDeviceRequest,
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    user = session.get(User, UUID(str(current_user["id"])))
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")
    dev = gps_install_service.claim_device_by_code(session, user, data.claim_code)
    return {"claimed": True, "device": _serialize_device_for_client(session, dev)}


@router.post("/devices/{device_id}/transfer")
async def transfer_gps_device(
    device_id: UUID,
    data: TransferDeviceRequest,
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    return await gps_install_service.transfer_device_ownership(
        session=session,
        current_owner_id=UUID(str(current_user["id"])),
        device_id=device_id,
        new_owner_phone=data.new_owner_phone,
        new_holder_name=data.new_holder_name,
        new_holder_document=data.new_holder_document,
    )


@router.get("/plans")
async def list_gps_plans(
    sim_cost_cop: float = Query(default=7000.0, ge=0.0),
    vehicle_count: int = Query(default=1, ge=1),
    session: Session = Depends(get_session),
):
    plans = session.exec(
        select(GpsPlan).where(GpsPlan.is_active == True).order_by(GpsPlan.months.asc())  # noqa: E712
    ).all()
    return {
        "plans": [
            {
                "id": str(p.id),
                "code": p.code,
                "name": p.name,
                "months": p.months,
                "discount_pct": p.discount_pct,
                "pricing": calculate_plan_pricing(
                    sim_cost_cop=sim_cost_cop,
                    months=p.months,
                    tec360_margin_cop=p.tec360_margin_cop,
                    vehicle_count=vehicle_count,
                ),
            }
            for p in plans
        ],
        "grace_days": settings.GPS_GRACE_DAYS,
    }


@router.post("/subscriptions/checkout")
async def create_subscription_checkout(
    data: RenewalCheckoutRequest,
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    return gps_subscription_service.create_renewal_checkout(
        session=session,
        user_id=UUID(str(current_user["id"])),
        device_ids=data.device_ids,
        plan_code=data.plan_code,
    )


@router.post("/subscriptions/confirm-payment")
async def confirm_subscription_payment(
    data: ConfirmRenewalRequest,
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    if current_user.get("role") != "admin" and (
        settings.ENVIRONMENT == "production" or not settings.SIMULATION_ENABLED
    ):
        raise HTTPException(
            status_code=403,
            detail="Confirmación manual deshabilitada; requiere validación de pasarela Wompi.",
        )

    # Verificar que las suscripciones de esa referencia pertenezcan al usuario (o sea admin)
    subs = session.exec(
        select(GpsSubscription).where(GpsSubscription.payment_reference == data.payment_reference)
    ).all()
    if not subs:
        raise HTTPException(status_code=404, detail="Referencia no encontrada.")
    if current_user.get("role") != "admin":
        for sub in subs:
            dev = session.get(GpsDevice, sub.device_id)
            if not dev or str(dev.owner_id) != str(current_user["id"]):
                raise HTTPException(status_code=403, detail="No autorizado para confirmar este pago.")

    confirmed = await gps_subscription_service.confirm_renewal_payment(
        session=session,
        payment_reference=data.payment_reference,
        external_tx_id=data.external_tx_id,
    )
    return {
        "confirmed": True,
        "subscriptions_updated": len(confirmed),
        "expires_at": confirmed[0].expires_at.isoformat() if confirmed else None,
    }
