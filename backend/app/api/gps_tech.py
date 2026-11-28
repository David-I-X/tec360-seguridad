"""
Endpoints GPS para Técnicos Instaladores y Subdistribuidores (Talleres / Organizations).
"""
from datetime import datetime, timedelta
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlmodel import Session, select

from app.core.config import settings
from app.core.database import get_session
from app.core.security import require_roles
from app.models.gps import (
    GpsDevice,
    GpsDeviceModel,
    GpsDeviceStatus,
    GpsSubscription,
    SimCard,
    SimPlan,
)
from app.models.organization import Organization, OrganizationMember, OrgMemberStatus
from app.models.service import Service, ServiceStatus, ServiceType
from app.models.user import User
from app.services.gps_install_service import (
    GPS_CERT_COURSE_SLUG,
    gps_install_service,
    verify_tech_gps_certified,
)
from app.services.gps_live_cache import gps_live_cache
from app.services.gps_subscription_service import get_tech_commission_rate

router = APIRouter(prefix="/gps-tech", tags=["GPS Técnicos y Subdistribuidores"])


class TechInstallRequest(BaseModel):
    imei_raw: str
    plate: str
    alias: str
    vehicle_type: str = "motorcycle"
    model_id: UUID
    sim_plan_id: UUID
    sim_iccid: str
    sim_phone: str
    holder_name: str
    holder_document: str
    service_id: Optional[UUID] = None
    client_phone: Optional[str] = None
    device_password: Optional[str] = None


class SimulateSignalRequest(BaseModel):
    valid_gps: bool = True
    lat: float = 6.2442
    lng: float = -75.5812


def _serialize_device_for_tech(session: Session, dev: GpsDevice) -> dict:
    """
    Aplica la regla de privacidad de 24 horas:
    el técnico/subdistribuidor SOLO ve coordenadas durante las 24h posteriores a la instalación.
    """
    now = datetime.utcnow()
    within_24h = dev.installed_at is None or (now - dev.installed_at) <= timedelta(hours=24)

    live = gps_live_cache.get_state(dev.traccar_unique_id) or {}
    last_seen = live.get("server_received_at") or dev.last_seen_at
    is_online = bool(last_seen and (now - last_seen) <= timedelta(minutes=5))

    sim = session.get(SimCard, dev.sim_card_id)
    sim_plan = session.get(SimPlan, sim.sim_plan_id) if sim else None
    latest_sub = session.exec(
        select(GpsSubscription)
        .where(GpsSubscription.device_id == dev.id)
        .order_by(GpsSubscription.expires_at.desc())
    ).first()
    owner = session.get(User, dev.owner_id) if dev.owner_id else None

    return {
        "id": str(dev.id),
        "plate": dev.plate,
        "alias": dev.alias,
        "imei_raw": dev.imei_raw,
        "traccar_unique_id": dev.traccar_unique_id,
        "status": dev.status,
        "is_online": is_online,
        "owner_name": owner.full_name if owner else (sim.holder_name if sim else "Pendiente reclamar"),
        "sim_operator": sim_plan.operator if sim_plan else "-",
        "last_seen_at": last_seen.isoformat() if last_seen else None,
        "installed_at": dev.installed_at.isoformat() if dev.installed_at else None,
        "expires_at": latest_sub.expires_at.isoformat() if latest_sub else None,
        "subscription_status": latest_sub.status if latest_sub else "none",
        "location_hidden_privacy": not within_24h,
        "last_lat": (live.get("lat") if live.get("lat") is not None else dev.last_lat) if within_24h else None,
        "last_lng": (live.get("lng") if live.get("lng") is not None else dev.last_lng) if within_24h else None,
    }


@router.get("/catalog")
async def get_tech_gps_catalog(
    current_user: dict = Depends(require_roles("technician", "company_admin", "admin", "reaction_team")),
    session: Session = Depends(get_session),
):
    tech_id = UUID(str(current_user["id"]))
    role = str(current_user.get("role", "technician"))

    models = session.exec(
        select(GpsDeviceModel).where(GpsDeviceModel.is_active == True).order_by(GpsDeviceModel.is_generic.asc(), GpsDeviceModel.brand.asc())  # noqa: E712
    ).all()
    sim_plans = session.exec(
        select(SimPlan).where(SimPlan.is_active == True).order_by(SimPlan.operator.asc())  # noqa: E712
    ).all()

    is_certified = verify_tech_gps_certified(session, tech_id, role)
    commission_rate = get_tech_commission_rate(session, tech_id)
    active_devices_count = len(
        session.exec(
            select(GpsDevice).where(
                GpsDevice.installer_id == tech_id,
                GpsDevice.status.in_(
                    [GpsDeviceStatus.active.value, GpsDeviceStatus.gps_fixed.value, GpsDeviceStatus.grace_period.value]
                ),
            )
        ).all()
    )

    # Servicios activos del técnico para Camino A
    active_services = session.exec(
        select(Service).where(
            Service.technician_id == tech_id,
            Service.service_type == ServiceType.gps_installation.value,
            Service.status.in_([ServiceStatus.assigned.value, ServiceStatus.arrived.value, ServiceStatus.in_progress.value]),
        )
    ).all()

    return {
        "is_certified": is_certified,
        "required_course_slug": GPS_CERT_COURSE_SLUG,
        "active_devices_count": active_devices_count,
        "pro_tier_threshold": settings.GPS_PRO_TECH_MIN_ACTIVE_DEVICES,
        "is_pro_tier": active_devices_count >= settings.GPS_PRO_TECH_MIN_ACTIVE_DEVICES,
        "effective_commission_rate": commission_rate,
        "public_host": settings.TRACCAR_PUBLIC_HOST,
        "public_ip": settings.TRACCAR_PUBLIC_IP,
        "models": [
            {
                "id": str(m.id),
                "brand": m.brand,
                "model": m.model,
                "traccar_protocol": m.traccar_protocol,
                "port": m.port,
                "network_type": m.network_type,
                "id_format_rule": m.id_format_rule,
                "default_device_password": m.default_device_password,
                "supports_dns": m.supports_dns,
                "is_generic": m.is_generic,
            }
            for m in models
        ],
        "sim_plans": [
            {
                "id": str(s.id),
                "operator": s.operator,
                "package_name": s.package_name,
                "recharge_cost_cop": s.recharge_cost_cop,
                "validity_days": s.validity_days,
                "apn": s.apn,
            }
            for s in sim_plans
        ],
        "active_gps_services": [
            {
                "id": str(svc.id),
                "title": svc.title,
                "vehicle_plate": svc.vehicle_plate,
                "vehicle_type": svc.vehicle_type,
                "client_id": str(svc.client_id),
            }
            for svc in active_services
        ],
    }


@router.post("/install")
async def install_gps_device(
    data: TechInstallRequest,
    current_user: dict = Depends(require_roles("technician", "company_admin", "admin", "reaction_team")),
    session: Session = Depends(get_session),
):
    return await gps_install_service.register_installation(
        session=session,
        installer=current_user,
        imei_raw=data.imei_raw,
        plate=data.plate,
        alias=data.alias,
        vehicle_type=data.vehicle_type,
        model_id=data.model_id,
        sim_plan_id=data.sim_plan_id,
        sim_iccid=data.sim_iccid,
        sim_phone=data.sim_phone,
        holder_name=data.holder_name,
        holder_document=data.holder_document,
        service_id=data.service_id,
        client_phone=data.client_phone,
        device_password=data.device_password,
    )


@router.get("/install/{device_id}/status")
async def get_installation_signal_status(
    device_id: UUID,
    current_user: dict = Depends(require_roles("technician", "company_admin", "admin", "reaction_team")),
    session: Session = Depends(get_session),
):
    dev = session.get(GpsDevice, device_id)
    if not dev:
        raise HTTPException(status_code=404, detail="Dispositivo no encontrado.")
    if current_user.get("role") != "admin" and str(dev.installer_id) != str(current_user["id"]):
        raise HTTPException(status_code=403, detail="No autorizado.")

    now = datetime.utcnow()
    within_24h = (
        current_user.get("role") == "admin"
        or dev.installed_at is None
        or (now - dev.installed_at) <= timedelta(hours=24)
    )
    live = gps_live_cache.get_state(dev.traccar_unique_id) or {}
    return {
        "device_id": str(dev.id),
        "status": dev.status,
        "gprs_connected": dev.status
        in (
            GpsDeviceStatus.gprs_connected.value,
            GpsDeviceStatus.gps_fixed.value,
            GpsDeviceStatus.active.value,
        ),
        "gps_fixed": dev.status in (GpsDeviceStatus.gps_fixed.value, GpsDeviceStatus.active.value),
        "location_hidden_privacy": not within_24h,
        "lat": (live.get("lat") if live.get("lat") is not None else dev.last_lat) if within_24h else None,
        "lng": (live.get("lng") if live.get("lng") is not None else dev.last_lng) if within_24h else None,
        "last_seen_at": dev.last_seen_at.isoformat() if dev.last_seen_at else None,
    }


@router.post("/install/{device_id}/simulate-signal")
async def simulate_first_signal(
    device_id: UUID,
    data: SimulateSignalRequest,
    current_user: dict = Depends(require_roles("technician", "company_admin", "admin")),
    session: Session = Depends(get_session),
):
    if settings.ENVIRONMENT == "production" and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Solo disponible para administradores en producción.")

    dev = session.get(GpsDevice, device_id)
    if not dev:
        raise HTTPException(status_code=404, detail="Dispositivo no encontrado.")

    now = datetime.utcnow()
    dev.last_lat = data.lat
    dev.last_lng = data.lng
    dev.last_seen_at = now
    dev.updated_at = now
    if data.valid_gps:
        if not dev.installed_at:
            dev.installed_at = now
        dev.status = GpsDeviceStatus.active.value if dev.owner_id else GpsDeviceStatus.gps_fixed.value
    else:
        dev.status = GpsDeviceStatus.gprs_connected.value

    session.add(dev)
    session.commit()
    session.refresh(dev)
    return {"device_id": str(dev.id), "status": dev.status, "lat": dev.last_lat, "lng": dev.last_lng}


@router.get("/my-portfolio")
async def get_tech_portfolio(
    current_user: dict = Depends(require_roles("technician", "company_admin", "admin", "reaction_team")),
    session: Session = Depends(get_session),
):
    tech_id = UUID(str(current_user["id"]))
    devices = session.exec(
        select(GpsDevice)
        .where(GpsDevice.installer_id == tech_id)
        .order_by(GpsDevice.created_at.desc())
    ).all()
    items = [_serialize_device_for_tech(session, d) for d in devices]
    return {
        "total": len(items),
        "online": sum(1 for i in items if i["is_online"]),
        "grace_period": sum(1 for i in items if i["status"] == GpsDeviceStatus.grace_period.value),
        "suspended": sum(1 for i in items if i["status"] == GpsDeviceStatus.suspended.value),
        "devices": items,
    }


@router.get("/organization-portfolio")
async def get_organization_gps_portfolio(
    organization_id: Optional[UUID] = Query(default=None),
    current_user: dict = Depends(require_roles("company_admin", "technician", "admin")),
    session: Session = Depends(get_session),
):
    user_id = UUID(str(current_user["id"]))
    org: Optional[Organization] = None
    if organization_id and current_user.get("role") == "admin":
        org = session.get(Organization, organization_id)
    else:
        org = session.exec(select(Organization).where(Organization.owner_id == user_id)).first()
        if not org:
            member = session.exec(
                select(OrganizationMember).where(
                    OrganizationMember.user_id == user_id,
                    OrganizationMember.status == OrgMemberStatus.active.value,
                )
            ).first()
            if member:
                org = session.get(Organization, member.organization_id)

    if not org:
        return {"organization": None, "members": [], "devices": [], "summary": {"total": 0, "active": 0}}

    members = session.exec(
        select(OrganizationMember).where(OrganizationMember.organization_id == org.id)
    ).all()
    devices = session.exec(
        select(GpsDevice)
        .where(GpsDevice.organization_id == org.id)
        .order_by(GpsDevice.created_at.desc())
    ).all()

    serialized = [_serialize_device_for_tech(session, d) for d in devices]
    member_list = []
    for m in members:
        u = session.get(User, m.user_id)
        tech_devs = [d for d in devices if d.installer_id == m.user_id]
        member_list.append(
            {
                "user_id": str(m.user_id),
                "full_name": u.full_name if u else "Técnico",
                "org_role": m.org_role,
                "devices_installed": len(tech_devs),
            }
        )

    return {
        "organization": {"id": str(org.id), "name": org.name, "nit": org.nit, "city": org.city},
        "members": member_list,
        "summary": {
            "total": len(serialized),
            "active": sum(1 for i in serialized if i["status"] in ("active", "gps_fixed")),
            "grace_period": sum(1 for i in serialized if i["status"] == "grace_period"),
            "suspended": sum(1 for i in serialized if i["status"] == "suspended"),
        },
        "devices": serialized,
    }
