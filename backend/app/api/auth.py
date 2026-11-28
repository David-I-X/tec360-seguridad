import logging
import random
import re
from datetime import datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlmodel import Session, select

from app.core.auth_utils import create_access_token, create_refresh_token
from app.core.config import settings
from app.core.database import get_session
from app.core.rate_limit import limiter
from app.core.security import get_current_user
from app.models.user import User
from app.services.sas_service import sync_contact_to_sas

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])

# In-memory OTP storage {phone: {"code": "123456", "expires": datetime}}
_otp_store: dict[str, dict] = {}

OTP_EXPIRY_MINUTES = 5
FIXED_OTP_CODE = "123456"

def normalize_phone(phone: str, default_country: str = "CO") -> str:
    """
    Normaliza un número celular a formato E.164.
    Soporta Colombia (+57) y México (+52).
    """
    cleaned = re.sub(r"[^\d+]", "", phone.strip())

    # 1. México explícito (+52 o 52)
    if cleaned.startswith("+52"):
        digits = cleaned[3:]
        # Tolerar prefijo móvil histórico mexicano '1' (+521XXXXXXXXXX -> +52XXXXXXXXXX)
        if len(digits) == 11 and digits.startswith("1"):
            digits = digits[1:]
        return f"+52{digits}"

    if cleaned.startswith("52") and len(cleaned) in (12, 13):
        digits = cleaned[2:]
        if len(digits) == 11 and digits.startswith("1"):
            digits = digits[1:]
        if len(digits) == 10:
            return f"+52{digits}"

    # 2. Colombia explícito (+57 o 57)
    if cleaned.startswith("+57"):
        return cleaned

    if cleaned.startswith("57") and len(cleaned) == 12:
        return f"+{cleaned}"

    # 3. Número sin indicativo internacional
    cleaned_digits = cleaned.lstrip("+")
    if default_country == "MX":
        return f"+52{cleaned_digits}"

    # Por defecto Colombia (+57)
    return f"+57{cleaned_digits}"

# --- SCHEMAS ---
class OTPRequest(BaseModel):
    phone: str

class OTPVerify(BaseModel):
    phone: str
    code: str

class FirebaseVerifyRequest(BaseModel):
    id_token: str

class OnboardingRequest(BaseModel):
    full_name: str
    email: str = None
    user_type: str  # client, technician, company_admin
    company_name: str = None
    nit: str = None
    city: str = "Medellín"
    dispatch_mode: str = "manual"
    organization_id: str = None

class RefreshTokenRequest(BaseModel):
    refresh_token: str

# --- ENDPOINTS ---

@router.post("/request-otp")
@limiter.limit("3/minute")
async def request_otp(data: OTPRequest, request: Request):
    phone_norm = normalize_phone(data.phone)
    if settings.SMS_ENABLED:
        # Real SMS mode: generate random code and send via Twilio
        from app.services.sms_service import sms_service
        code = str(random.randint(100000, 999999))
        expires = datetime.utcnow() + timedelta(minutes=OTP_EXPIRY_MINUTES)
        _otp_store[phone_norm] = {"code": code, "expires": expires}
        
        sent = await sms_service.send_otp(phone_norm, code)
        if not sent:
            logger.error(f"Failed to send OTP to {phone_norm}")
            raise HTTPException(
                status_code=500, 
                detail="Error al enviar el código SMS. Intenta de nuevo."
            )
        
        logger.info(f"OTP sent via SMS to {phone_norm}")
        return {
            "success": True, 
            "message": "Código de verificación enviado por SMS",
            "phone": phone_norm, 
            "expires_in_minutes": OTP_EXPIRY_MINUTES
        }
    elif settings.ENVIRONMENT == "production":
        raise HTTPException(
            status_code=503,
            detail="Autenticación por SMS OTP deshabilitada en producción. Usa Firebase Phone Auth.",
        )
    else:
        # Dev/free mode: fixed code, no SMS sent
        expires = datetime.utcnow() + timedelta(minutes=OTP_EXPIRY_MINUTES)
        _otp_store[phone_norm] = {"code": FIXED_OTP_CODE, "expires": expires}
        
        logger.info(f"OTP (dev mode, fixed code) for {phone_norm}")
        return {
            "success": True, 
            "message": f"Código de verificación: {FIXED_OTP_CODE}",
            "phone": phone_norm, 
            "expires_in_minutes": OTP_EXPIRY_MINUTES
        }


@router.post("/verify-otp")
@limiter.limit("5/minute")
async def verify_otp(data: OTPVerify, request: Request, session: Session = Depends(get_session)):
    if not settings.SMS_ENABLED and settings.ENVIRONMENT == "production":
        raise HTTPException(
            status_code=503,
            detail="Autenticación por SMS OTP deshabilitada en producción.",
        )

    phone_norm = normalize_phone(data.phone)
    # Check OTP from store
    stored = _otp_store.get(phone_norm)
    
    if not stored:
        raise HTTPException(status_code=400, detail="No se ha solicitado un código para este número")
    
    if datetime.utcnow() > stored["expires"]:
        del _otp_store[phone_norm]
        raise HTTPException(status_code=400, detail="El código ha expirado. Solicita uno nuevo.")
    
    if data.code != stored["code"]:
        raise HTTPException(status_code=400, detail="Código inválido")
    
    # OTP verified — remove from store
    del _otp_store[phone_norm]

    # Find or Create User (match either normalized or raw)
    statement = select(User).where(
        (User.phone == phone_norm) | 
        (User.phone == data.phone) |
        (User.phone == data.phone.replace("+57", "")) |
        (User.phone == data.phone.replace("+52", ""))
    )
    user = session.exec(statement).first()
    
    is_new_user = False
    
    if not user:
        is_new_user = True
        # Create minimal user
        user = User(
            email=f"{phone_norm.replace('+', '')}@temp.com", # Temporary email
            phone=phone_norm,
            hashed_password="nopassword", # OTP users don't have passwords
            role="client",
            is_active=True
        )
        session.add(user)
        session.commit()
        session.refresh(user)
    elif not user.is_active:
        raise HTTPException(status_code=403, detail="Cuenta desactivada")

    # Generate Tokens
    access_token = create_access_token(
        subject=user.id,
        expires_delta=timedelta(days=7),
        extra_claims={"role": user.role}
    )
    refresh_token = create_refresh_token(
        subject=user.id,
        extra_claims={"role": user.role}
    )
    
    return {
        "success": True,
        "message": "Login exitoso",
        "access_token": access_token,
        "refresh_token": refresh_token,
        "user": {
            "id": str(user.id),
            "phone": user.phone,
            "email": user.email,
            "role": user.role,
            "full_name": user.full_name,
            "avatar_url": user.avatar_url,
            "onboarding_completed": bool(user.full_name)
        },
        "is_new_user": is_new_user
    }


@router.post("/firebase-verify")
@limiter.limit("10/minute")
async def firebase_verify(
    data: FirebaseVerifyRequest,
    request: Request,
    session: Session = Depends(get_session)
):
    """
    Verifica el idToken emitido por Firebase Phone Authentication.
    Valida la firma criptográfica con Google, extrae el número de celular verificado,
    busca o crea al usuario en PostgreSQL y emite los tokens JWT de sesión de Tec360.
    """
    from app.services.firebase_service import firebase_service
    decoded = firebase_service.verify_id_token(data.id_token)

    phone_raw = decoded.get("phone_number")
    if not phone_raw:
        raise HTTPException(
            status_code=400,
            detail="El token de Firebase no contiene un número telefónico verificado."
        )

    phone_norm = normalize_phone(phone_raw)

    # Buscar o crear usuario en PostgreSQL
    statement = select(User).where(
        (User.phone == phone_norm) |
        (User.phone == phone_raw) |
        (User.phone == phone_raw.replace("+57", "")) |
        (User.phone == phone_raw.replace("+52", ""))
    )
    user = session.exec(statement).first()
    is_new_user = False

    if not user:
        is_new_user = True
        user = User(
            email=f"{phone_norm.replace('+', '')}@temp.com",
            phone=phone_norm,
            hashed_password="nopassword",
            role="client",
            is_active=True
        )
        session.add(user)
        session.commit()
        session.refresh(user)
    elif not user.is_active:
        raise HTTPException(status_code=403, detail="Cuenta desactivada")

    # Generar tokens de sesión de Tec360
    access_token = create_access_token(
        subject=user.id,
        expires_delta=timedelta(days=7),
        extra_claims={"role": user.role}
    )
    refresh_token = create_refresh_token(
        subject=user.id,
        extra_claims={"role": user.role}
    )

    return {
        "success": True,
        "message": "Autenticación exitosa con Firebase",
        "access_token": access_token,
        "refresh_token": refresh_token,
        "user": {
            "id": str(user.id),
            "phone": user.phone,
            "email": user.email,
            "role": user.role,
            "full_name": user.full_name,
            "avatar_url": user.avatar_url,
            "onboarding_completed": bool(user.full_name)
        },
        "is_new_user": is_new_user
    }


@router.post("/onboarding")
async def complete_onboarding(
    data: OnboardingRequest, 
    background_tasks: BackgroundTasks,
    current_user_data: dict = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    user_id = current_user_data["id"]
    user = session.get(User, UUID(str(user_id)))
    
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
        
    user.full_name = data.full_name
    if data.email:
        user.email = data.email
    # Allow client, technician, or company_admin (Taller) via public onboarding
    if data.user_type not in ("client", "technician", "company_admin"):
        raise HTTPException(status_code=403, detail="Rol no permitido desde el registro público")
    user.role = data.user_type

    session.add(user)
    session.commit()
    session.refresh(user)

    is_new_technician = False
    organization_summary = None
    if user.role == "company_admin":
        from app.api.organizations import create_organization_for_owner
        workshop_name = (data.company_name or "").strip() or f"Taller {data.full_name.strip()}"
        org = create_organization_for_owner(
            session=session,
            owner_user=user,
            name=workshop_name,
            nit=data.nit,
            email=data.email,
            city=data.city or "Medellín",
            dispatch_mode=data.dispatch_mode if data.dispatch_mode in ("manual", "direct") else "manual",
        )
        organization_summary = {
            "id": str(org.id),
            "name": org.name,
            "nit": org.nit,
            "city": org.city,
            "dispatch_mode": org.dispatch_mode,
            "wallet_balance": org.wallet_balance,
            "welcome_bonus_granted": org.welcome_bonus_granted,
        }
    elif user.role == "technician":
        from app.models.technician import Technician
        from app.models.organization import Organization, OrganizationMember, OrgMemberStatus
        from app.models.credit import TechnicianCredit

        existing_tech = session.exec(select(Technician).where(Technician.user_id == user.id)).first()
        if not existing_tech:
            new_tech = Technician(
                user_id=user.id,
                is_available=True,
                is_verified=False,
                rank="bronze",
                rank_points=0,
                certifications_count=0,
            )
            session.add(new_tech)
            session.commit()
            is_new_technician = True

        # Vincularse a una Organización/Taller existente requiere invitación previa del taller
        if data.organization_id and data.organization_id.strip():
            try:
                org_uuid = UUID(data.organization_id.strip())
                org = session.get(Organization, org_uuid)
            except Exception:
                org = None

            if not org or not org.is_active:
                raise HTTPException(status_code=404, detail="Taller no encontrado o inactivo")

            existing_mem = session.exec(
                select(OrganizationMember).where(
                    OrganizationMember.user_id == user.id,
                    OrganizationMember.status == OrgMemberStatus.active.value,
                )
            ).first()
            if existing_mem and existing_mem.organization_id != org.id:
                raise HTTPException(
                    status_code=409,
                    detail="Ya perteneces activamente a otro taller",
                )

            if not existing_mem:
                user_phone_norm = normalize_phone(user.phone) if user.phone else ""
                invited_mem = session.exec(
                    select(OrganizationMember).where(
                        OrganizationMember.organization_id == org.id,
                        OrganizationMember.status == OrgMemberStatus.invited.value,
                        (OrganizationMember.user_id == user.id)
                        | (OrganizationMember.invited_phone == user.phone)
                        | (OrganizationMember.invited_phone == user_phone_norm),
                    )
                ).first()
                if not invited_mem:
                    raise HTTPException(
                        status_code=403,
                        detail="Se requiere una invitación previa del taller para vincularte.",
                    )
                invited_mem.user_id = user.id
                invited_mem.status = OrgMemberStatus.active.value
                invited_mem.updated_at = datetime.utcnow()
                session.add(invited_mem)

            # Asegurar que no reciba bono individual duplicado (usa billetera corporativa del taller)
            tech_credit = session.exec(
                select(TechnicianCredit).where(TechnicianCredit.technician_id == user.id)
            ).first()
            if not tech_credit:
                tech_credit = TechnicianCredit(
                    technician_id=user.id,
                    balance=0.0,
                    total_recharged=0.0,
                    total_consumed=0.0,
                    welcome_bonus_granted=True,
                )
                session.add(tech_credit)

            session.commit()
            organization_summary = {
                "id": str(org.id),
                "name": org.name,
                "nit": org.nit,
                "city": org.city,
                "dispatch_mode": org.dispatch_mode,
            }

    # Background task for CRM sync
    async def sync_and_save(uid: str):
        from app.core.database import engine
        from sqlmodel import Session as SqlSession
        with SqlSession(engine) as bg_session:
            bg_user = bg_session.get(User, uid)
            if bg_user:
                sas_id = await sync_contact_to_sas(bg_user)
                if sas_id:
                    bg_user.sas_contact_id = sas_id
                    bg_session.add(bg_user)
                    bg_session.commit()

    background_tasks.add_task(sync_and_save, user.id)

    new_access_token = create_access_token(
        subject=user.id,
        expires_delta=timedelta(days=7),
        extra_claims={"role": user.role},
    )
    new_refresh_token = create_refresh_token(
        subject=user.id,
        extra_claims={"role": user.role},
    )

    return {
        "success": True,
        "message": "Perfil actualizado",
        "access_token": new_access_token,
        "refresh_token": new_refresh_token,
        "organization": organization_summary,
        "user": {
            "id": str(user.id),
            "phone": user.phone,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "avatar_url": user.avatar_url,
            "onboarding_completed": True,
            "is_new_technician": is_new_technician,
        }
    }

@router.post("/refresh")
async def refresh_tokens(
    data: RefreshTokenRequest,
    session: Session = Depends(get_session)
):
    """Exchange a valid refresh token for a new access+refresh token pair."""
    from jose import jwt, JWTError
    from app.core.config import settings as cfg
    
    try:
        payload = jwt.decode(data.refresh_token, cfg.SECRET_KEY, algorithms=[cfg.ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=401, detail="Refresh token inválido o expirado")
    
    if payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Token no es de tipo refresh")
    
    user_id = payload.get("sub")
    try:
        user = session.get(User, UUID(str(user_id)))
    except (ValueError, TypeError):
        user = None
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Usuario no encontrado o inactivo")
    
    new_access = create_access_token(
        subject=user.id,
        expires_delta=timedelta(days=7),
        extra_claims={"role": user.role}
    )
    new_refresh = create_refresh_token(
        subject=user.id,
        extra_claims={"role": user.role}
    )
    
    return {
        "success": True,
        "access_token": new_access,
        "refresh_token": new_refresh
    }


@router.get("/me")
async def get_me(
    current_user_data: dict = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    user_id = current_user_data["id"]
    user = session.get(User, UUID(str(user_id)))
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Usuario no encontrado o inactivo")
    return {
        "success": True,
        "user": {
            "id": str(user.id),
            "email": user.email,
            "phone": user.phone,
            "role": user.role,
            "full_name": user.full_name,
            "avatar_url": user.avatar_url,
            "city": getattr(user, "city", None),
            "is_active": user.is_active,
            "onboarding_completed": bool(user.full_name),
        },
    }


@router.delete("/me")
async def delete_my_account(
    current_user_data: dict = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """
    Deactivate account and anonymize personal data.
    Complies with Google Play Store Data Safety Account Deletion requirement.
    """
    user_id = current_user_data["id"]
    user = session.get(User, UUID(str(user_id)))
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    user.is_active = False
    user.full_name = "Usuario Eliminado"
    user.email = f"deleted_{user.id}@tec360.internal"
    user.phone = f"deleted_{user.id}"
    user.avatar_url = None
    session.add(user)
    session.commit()

    return {
        "success": True,
        "message": "Tu cuenta y datos personales han sido eliminados correctamente."
    }