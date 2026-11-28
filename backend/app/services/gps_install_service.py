"""
Servicio de instalación, programación SMS multimarca y asociación de dispositivos GPS (Caminos A, B y C).
"""
from datetime import datetime, timedelta
import json
import logging
import secrets
from typing import Any, Dict, List, Optional, Tuple
from uuid import UUID

from fastapi import HTTPException, status
from sqlmodel import Session, select

from app.core.config import settings
from app.api.auth import normalize_phone
from app.models.course import Course, Enrollment, EnrollmentStatus
from app.models.gps import (
    GpsClaimInvite,
    GpsDevice,
    GpsDeviceModel,
    GpsDeviceStatus,
    GpsSubscription,
    GpsSubscriptionStatus,
    SimCard,
    SimCardStatus,
    SimPlan,
    SimRecharge,
    SimRechargeProviderType,
    SimRechargeStatus,
    compute_traccar_unique_id,
)
from app.models.organization import OrganizationMember, OrgMemberStatus
from app.models.service import Service, ServiceType
from app.models.user import User
from app.services.sms_service import sms_service
from app.services.traccar_service import traccar_service

logger = logging.getLogger(__name__)

GPS_CERT_COURSE_SLUG = "certificacion-instalacion-gps-tec360"


def verify_tech_gps_certified(session: Session, user_id: UUID, role: str = "technician") -> bool:
    """Verifica si el técnico aprobó el curso obligatorio de instalación GPS en Escuela Tec."""
    if role == "admin":
        return True
    course = session.exec(select(Course).where(Course.slug == GPS_CERT_COURSE_SLUG)).first()
    if not course:
        return False
    enrollment = session.exec(
        select(Enrollment).where(
            Enrollment.user_id == user_id,
            Enrollment.course_id == course.id,
            Enrollment.status == EnrollmentStatus.completed.value,
        )
    ).first()
    return enrollment is not None


def build_sms_commands_for_device(
    model: GpsDeviceModel,
    sim_plan: SimPlan,
    device_password: str,
    unique_id: str,
) -> List[Dict[str, Any]]:
    """
    Construye la lista ordenada de comandos SMS (APN, IP/DNS, puerto y UTC 0 obligatorio).
    """
    try:
        templates = json.loads(model.sms_setup_templates or "[]")
    except json.JSONDecodeError:
        templates = []

    pwd = device_password if device_password is not None else (model.default_device_password or "")
    replacements = {
        "{apn}": sim_plan.apn,
        "{apn_user}": sim_plan.apn_user or "",
        "{apn_pass}": sim_plan.apn_pass or "",
        "{password}": pwd,
        "{server_dns}": settings.TRACCAR_PUBLIC_HOST if model.supports_dns else settings.TRACCAR_PUBLIC_IP,
        "{server_ip}": settings.TRACCAR_PUBLIC_IP,
        "{port}": str(model.port),
        "{id}": unique_id,
    }

    commands: List[Dict[str, Any]] = []
    for item in templates:
        raw_cmd = str(item.get("cmd", ""))
        for key, val in replacements.items():
            raw_cmd = raw_cmd.replace(key, val)
        # Limpiar comas o espacios sobrantes cuando apn_user/apn_pass están vacíos
        cleaned_cmd = " ".join(raw_cmd.split()).replace(", ,#", "#").replace(",,#", "#")
        commands.append(
            {
                "step": item.get("step", len(commands) + 1),
                "title": item.get("title", "Comando SMS"),
                "command": cleaned_cmd,
            }
        )
    return commands


def render_device_sms(template: str, device_password: str, unique_id: str) -> str:
    """Renderiza una plantilla individual de comando SMS (corte o restauración de motor)."""
    return (
        str(template or "")
        .replace("{password}", device_password or "")
        .replace("{id}", unique_id)
    )


def can_complete_gps_service(session: Session, service_id: UUID) -> Tuple[bool, str]:
    """
    Impide cerrar un servicio `gps_installation` si tiene un GPS registrado
    que aún no ha enviado al menos su primera conexión/posición al servidor.
    """
    device = session.exec(
        select(GpsDevice).where(GpsDevice.service_id == service_id)
    ).first()
    if not device:
        return True, "OK"
    if device.status == GpsDeviceStatus.registered.value:
        return (
            False,
            "El equipo GPS aún no reporta su primera señal en el servidor Tec360. "
            "Verifica la configuración SMS/APN antes de completar el servicio.",
        )
    return True, "OK"


class GpsInstallService:
    """Orquesta el registro, programación y asociación de equipos GPS."""

    async def register_installation(
        self,
        session: Session,
        installer: Dict[str, Any],
        imei_raw: str,
        plate: str,
        alias: str,
        vehicle_type: str,
        model_id: UUID,
        sim_plan_id: UUID,
        sim_iccid: str,
        sim_phone: str,
        holder_name: str,
        holder_document: str,
        service_id: Optional[UUID] = None,
        client_phone: Optional[str] = None,
        device_password: Optional[str] = None,
    ) -> Dict[str, Any]:
        installer_id = UUID(str(installer["id"]))
        installer_role = str(installer.get("role", "technician"))

        if not verify_tech_gps_certified(session, installer_id, installer_role):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Debes aprobar el curso obligatorio 'Certificación en Instalación GPS Tec360' en Escuela Tec antes de registrar equipos.",
            )

        model = session.get(GpsDeviceModel, model_id)
        if not model or not model.is_active:
            raise HTTPException(status_code=404, detail="Modelo de GPS no encontrado en el catálogo.")

        sim_plan = session.get(SimPlan, sim_plan_id)
        if not sim_plan or not sim_plan.is_active:
            raise HTTPException(status_code=404, detail="Plan de operador SIM no encontrado.")

        clean_imei = "".join(ch for ch in imei_raw if ch.isdigit())
        if len(clean_imei) < 10:
            raise HTTPException(status_code=400, detail="IMEI inválido (mínimo 10 dígitos).")

        existing_device = session.exec(
            select(GpsDevice).where(GpsDevice.imei_raw == clean_imei)
        ).first()
        if existing_device:
            raise HTTPException(status_code=409, detail="Este IMEI ya se encuentra registrado en Tec360 GPS.")

        existing_sim = session.exec(
            select(SimCard).where(SimCard.iccid == sim_iccid.strip())
        ).first()
        if existing_sim:
            raise HTTPException(status_code=409, detail="Este ICCID de SIM ya está asignado a otro equipo.")

        # Resolver dueño del vehículo según Camino A (servicio) o Camino B (cliente propio)
        owner_id: Optional[UUID] = None
        target_client_phone = (client_phone or "").strip()

        if service_id:
            svc = session.get(Service, service_id)
            if not svc:
                raise HTTPException(status_code=404, detail="Servicio no encontrado.")
            svc_type = svc.service_type.value if hasattr(svc.service_type, "value") else str(svc.service_type)
            if svc_type != ServiceType.gps_installation.value:
                raise HTTPException(
                    status_code=400,
                    detail="Solo puedes asociar un GPS desde un servicio de tipo instalación GPS.",
                )
            owner_id = svc.client_id
            owner_user = session.get(User, owner_id)
            if owner_user and not target_client_phone:
                target_client_phone = owner_user.phone or ""
        else:
            if not target_client_phone:
                raise HTTPException(
                    status_code=400,
                    detail="Para clientes propios debes ingresar el celular del cliente para asociar el vehículo.",
                )
            existing_user = session.exec(
                select(User).where(User.phone == target_client_phone)
            ).first()
            if existing_user:
                owner_id = existing_user.id

        # Detectar si el técnico pertenece a un taller / subdistribuidor
        org_membership = session.exec(
            select(OrganizationMember).where(
                OrganizationMember.user_id == installer_id,
                OrganizationMember.status == OrgMemberStatus.active.value,
            )
        ).first()
        organization_id = org_membership.organization_id if org_membership else None

        unique_id = compute_traccar_unique_id(clean_imei, model.id_format_rule)
        effective_pwd = device_password if device_password is not None else (model.default_device_password or "")

        now = datetime.utcnow()
        first_month_end = now + timedelta(days=sim_plan.validity_days)
        grace_end = first_month_end + timedelta(days=settings.GPS_GRACE_DAYS)

        # 1. Crear SimCard (titular = cliente final)
        sim_card = SimCard(
            iccid=sim_iccid.strip(),
            phone_number=sim_phone.strip(),
            sim_plan_id=sim_plan.id,
            holder_name=holder_name.strip(),
            holder_document=holder_document.strip(),
            status=SimCardStatus.active.value,
            last_recharged_at=now,
            next_recharge_due_at=first_month_end,
        )
        session.add(sim_card)
        session.flush()

        # 2. Registrar dispositivo en Traccar (best effort si Traccar está offline en pruebas)
        traccar_id = await traccar_service.create_or_update_device(
            name=f"{plate.upper()} - {alias}",
            unique_id=unique_id,
            disabled=False,
            phone=sim_phone.strip(),
        )

        # 3. Crear GpsDevice
        device = GpsDevice(
            imei_raw=clean_imei,
            traccar_unique_id=unique_id,
            traccar_device_id=traccar_id,
            device_password=effective_pwd,
            plate=plate.strip().upper(),
            alias=alias.strip(),
            vehicle_type=vehicle_type,
            model_id=model.id,
            sim_card_id=sim_card.id,
            owner_id=owner_id,
            installer_id=installer_id,
            organization_id=organization_id,
            service_id=service_id,
            status=GpsDeviceStatus.registered.value,
        )
        session.add(device)
        session.flush()

        # 4. Mes 1: solo costo de recarga SIM ($0 margen Tec360), ya activada por el técnico
        sub = GpsSubscription(
            device_id=device.id,
            plan_id=None,
            is_first_month=True,
            sim_cost_cop=sim_plan.recharge_cost_cop,
            tec360_margin_cop=0.0,
            wompi_fee_estimate_cop=0.0,
            total_cop=sim_plan.recharge_cost_cop,
            starts_at=now,
            expires_at=first_month_end,
            grace_ends_at=grace_end,
            status=GpsSubscriptionStatus.active.value,
            payment_reference=f"FIRST-MONTH-{device.plate}-{str(device.id)[:8]}",
        )
        session.add(sub)
        session.flush()

        # 5. Registrar recarga inicial Mes 1 ejecutada por el técnico
        initial_recharge = SimRecharge(
            sim_card_id=sim_card.id,
            subscription_id=sub.id,
            amount_cop=sim_plan.recharge_cost_cop,
            provider=SimRechargeProviderType.initial_tech.value,
            status=SimRechargeStatus.completed.value,
            completed_by_id=installer_id,
            notes="Recarga Mes 1 activada por técnico en instalación ($0 comisión Tec360)",
            completed_at=now,
        )
        session.add(initial_recharge)

        # 6. Si es Camino B y el cliente aún no tiene cuenta (o para trazabilidad), crear GpsClaimInvite
        claim_invite: Optional[GpsClaimInvite] = None
        if not service_id and not owner_id:
            code = secrets.token_hex(6).upper()
            claim_invite = GpsClaimInvite(
                device_id=device.id,
                client_phone=target_client_phone,
                client_name=holder_name.strip(),
                client_document=holder_document.strip(),
                claim_code=code,
                expires_at=now + timedelta(days=30),
            )
            session.add(claim_invite)

        session.commit()
        session.refresh(device)

        if claim_invite:
            await sms_service.send_custom_sms(
                target_client_phone,
                f"Tec360 GPS: Tu técnico instaló el rastreador en {device.plate}. "
                f"Ingresa a tec-360.tech/gps y reclama tu vehículo con el código: {claim_invite.claim_code}",
            )

        sms_commands = build_sms_commands_for_device(model, sim_plan, effective_pwd, unique_id)

        return {
            "device_id": str(device.id),
            "imei_raw": device.imei_raw,
            "traccar_unique_id": device.traccar_unique_id,
            "traccar_device_id": device.traccar_device_id,
            "protocol": model.traccar_protocol,
            "port": model.port,
            "network_type": model.network_type,
            "sim_phone": sim_card.phone_number,
            "status": device.status,
            "owner_linked": owner_id is not None,
            "claim_code": claim_invite.claim_code if claim_invite else None,
            "first_month_total_cop": sub.total_cop,
            "first_month_margin_cop": 0.0,
            "expires_at": sub.expires_at.isoformat(),
            "sms_commands": sms_commands,
        }

    @staticmethod
    def _normalize_phone_digits(phone: Optional[str]) -> str:
        if not phone:
            return ""
        try:
            e164 = normalize_phone(phone)
        except Exception:
            e164 = phone
        digits = "".join(ch for ch in e164 if ch.isdigit())
        return digits[-10:] if len(digits) >= 10 else digits

    def claim_device_by_code(self, session: Session, user: User, claim_code: str) -> GpsDevice:
        """Asocia un GPS (Camino B/C) a la cuenta del cliente mediante su código de invitación."""
        invite = session.exec(
            select(GpsClaimInvite).where(
                GpsClaimInvite.claim_code == claim_code.strip().upper(),
                GpsClaimInvite.is_claimed == False,  # noqa: E712
            )
        ).first()
        if not invite:
            raise HTTPException(status_code=404, detail="Código de reclamación inválido o ya utilizado.")
        if invite.expires_at < datetime.utcnow():
            raise HTTPException(status_code=400, detail="El código de reclamación expiró.")

        user_phone = self._normalize_phone_digits(user.phone)
        invite_phone = self._normalize_phone_digits(invite.client_phone)
        if not user_phone or not invite_phone or user_phone != invite_phone:
            raise HTTPException(
                status_code=403,
                detail="Este código de reclamación pertenece a otro número de teléfono.",
            )

        device = session.get(GpsDevice, invite.device_id)
        if not device:
            raise HTTPException(status_code=404, detail="Dispositivo asociado no encontrado.")

        device.owner_id = user.id
        if device.status == GpsDeviceStatus.gps_fixed.value:
            device.status = GpsDeviceStatus.active.value
        device.updated_at = datetime.utcnow()
        invite.is_claimed = True
        invite.claimed_at = datetime.utcnow()

        session.add(device)
        session.add(invite)
        session.commit()
        session.refresh(device)
        return device

    async def transfer_device_ownership(
        self,
        session: Session,
        current_owner_id: UUID,
        device_id: UUID,
        new_owner_phone: str,
        new_holder_name: str,
        new_holder_document: str,
    ) -> Dict[str, Any]:
        """Camino C: Traspasa un vehículo con GPS activo a un nuevo dueño."""
        device = session.get(GpsDevice, device_id)
        if not device or device.owner_id != current_owner_id:
            raise HTTPException(status_code=404, detail="Dispositivo no encontrado en tu cuenta.")

        phone = new_owner_phone.strip()
        target_user = session.exec(select(User).where(User.phone == phone)).first()
        sim_card = session.get(SimCard, device.sim_card_id)
        if sim_card:
            sim_card.holder_name = new_holder_name.strip()
            sim_card.holder_document = new_holder_document.strip()
            session.add(sim_card)

        # Revocar enlace público de emergencia previo y rotar contraseña SMS del dispositivo
        device.emergency_share_token = None
        device.emergency_share_expires_at = None
        device.device_password = "".join(str(secrets.randbelow(10)) for _ in range(6))

        if target_user:
            device.owner_id = target_user.id
            device.updated_at = datetime.utcnow()
            session.add(device)
            session.commit()
            return {
                "transferred": True,
                "immediate": True,
                "new_owner_id": str(target_user.id),
                "claim_code": None,
            }

        code = secrets.token_hex(6).upper()
        invite = GpsClaimInvite(
            device_id=device.id,
            client_phone=phone,
            client_name=new_holder_name.strip(),
            client_document=new_holder_document.strip(),
            claim_code=code,
            expires_at=datetime.utcnow() + timedelta(days=15),
        )
        device.owner_id = None
        device.updated_at = datetime.utcnow()
        session.add(invite)
        session.add(device)
        session.commit()

        await sms_service.send_custom_sms(
            phone,
            f"Tec360 GPS: Te transfirieron el vehículo {device.plate}. "
            f"Ingresa a tec-360.tech/gps y reclama con el código: {code}",
        )
        return {
            "transferred": True,
            "immediate": False,
            "new_owner_id": None,
            "claim_code": code,
        }


gps_install_service = GpsInstallService()
