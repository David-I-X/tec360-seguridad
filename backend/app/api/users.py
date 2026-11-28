from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from app.core.database import get_session
from app.core.security import get_current_user
from app.models.user import User
from app.models.technician import Technician, ensure_technician_profile
from app.models.push_token import PlatformEnum, PushToken, PushTokenCreate
from app.services.push_service import validate_web_push_subscription
from pydantic import BaseModel

router = APIRouter(prefix="/users", tags=["users"])

# Schemas for this router only
class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    notification_preferences: Optional[dict] = None

class TechnicianUpdate(BaseModel):
    bio: Optional[str] = None
    experience_years: Optional[int] = None
    service_radius_km: Optional[int] = None
    specializations: Optional[list[str]] = None

@router.get("/me", summary="Get current user profile")
async def get_my_profile(
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    user = session.get(User, UUID(str(current_user["id"])))
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    response = {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role": user.role,
        "avatar_url": user.avatar_url,
        "city": user.city,
        "address": user.address,
        "is_active": user.is_active,
        "notification_preferences": user.notification_preferences,
    }
    
    if user.role == "technician":
        tech = session.exec(select(Technician).where(Technician.user_id == user.id)).first()
        if not tech:
            tech = ensure_technician_profile(session, user.id)
            session.commit()
        response["technician_profile"] = {
            "id": str(tech.id),
            "bio": tech.bio,
            "experience_years": tech.experience_years,
            "service_radius_km": tech.service_radius_km,
            "specializations": tech.specializations,
            "rank": tech.rank,
            "rank_points": tech.rank_points,
            "average_rating": tech.average_rating,
            "total_services": tech.total_services,
            "is_verified": tech.is_verified,
        }
            
    return response

@router.put("/me", summary="Update current user personal info")
async def update_my_profile(
    update_data: UserUpdate,
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    user = session.get(User, UUID(str(current_user["id"])))
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    update_dict = update_data.model_dump(exclude_unset=True)
    for key, value in update_dict.items():
        setattr(user, key, value)
        
    session.add(user)
    session.commit()
    return {"message": "Profile updated successfully"}

@router.put("/me/technician", summary="Update current user technician details")
async def update_my_technician_profile(
    update_data: TechnicianUpdate,
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    if current_user["role"] != "technician":
        raise HTTPException(status_code=403, detail="Not a technician")
        
    tech = ensure_technician_profile(session, current_user["id"])
        
    update_dict = update_data.model_dump(exclude_unset=True)
    for key, value in update_dict.items():
        setattr(tech, key, value)
        
    session.add(tech)
    session.commit()
    return {"message": "Technician profile updated successfully"}

@router.delete("/me", summary="Soft-delete current user account")
async def delete_my_account(
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    user = session.get(User, UUID(str(current_user["id"])))
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    user.is_active = False
    
    # Also disable technician profile if exists
    if user.role == "technician":
        tech = session.exec(select(Technician).where(Technician.user_id == user.id)).first()
        if tech:
            tech.is_available = False
            session.add(tech)
            
    session.add(user)
    session.commit()
    return {"message": "Account deactivated successfully"}

@router.post("/me/push-tokens", summary="Register a push notification token")
async def register_push_token(
    token_data: PushTokenCreate,
    current_user: dict = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    if token_data.platform in (
        PlatformEnum.web_push,
        PlatformEnum.pwa_ios,
        PlatformEnum.pwa_android,
        "web_push",
        "pwa_ios",
        "pwa_android",
    ):
        try:
            validate_web_push_subscription(token_data.token)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    user_id = UUID(str(current_user["id"]))
    existing = session.exec(select(PushToken).where(PushToken.token == token_data.token)).first()
    
    if existing:
        # If token exists but was assigned to another user (or disabled), reassign/enable
        if str(existing.user_id) != str(user_id) or not existing.is_active or existing.platform != token_data.platform:
            existing.user_id = user_id
            existing.is_active = True
            existing.platform = token_data.platform
            session.add(existing)
            session.commit()
            return {"message": "Token updated and re-registered successfully", "token_id": str(existing.id)}
        return {"message": "Token already registered", "token_id": str(existing.id)}
        
    new_token = PushToken(
        user_id=user_id,
        token=token_data.token,
        platform=token_data.platform,
        is_active=True
    )
    session.add(new_token)
    session.commit()
    return {"message": "Token registered successfully", "token_id": str(new_token.id)}
