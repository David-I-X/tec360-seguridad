"""
Módulo de seguridad - Validación de tokens JWT Locales
"""
from typing import Optional
from uuid import UUID
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from sqlmodel import Session
from app.core.config import settings
from app.core.database import get_session
from app.models.user import User

# OAuth2 scheme points to the login endpoint
oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login")
oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login", auto_error=False)


def _decode_access_payload(token: str) -> dict:
    """Decode JWT and enforce token type == 'access' with a valid subject."""
    payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    if payload.get("type") != "access" or not payload.get("sub"):
        raise JWTError("Invalid access token claims")
    return payload


def _ensure_user_active(session: Session, user_id: str) -> User:
    """Verify the user exists and remains active in PostgreSQL."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        user_uuid = UUID(str(user_id))
    except (ValueError, TypeError):
        raise credentials_exception
    user = session.get(User, user_uuid)
    if not user or not user.is_active:
        raise credentials_exception
    return user


async def get_optional_user(
    token: Optional[str] = Depends(oauth2_scheme_optional),
    session: Session = Depends(get_session),
) -> Optional[dict]:
    """
    Returns user dict if token is a valid active-user access JWT, else None.
    Does NOT raise HTTPException.
    """
    if not token:
        return None
    try:
        payload = _decode_access_payload(token)
        user_id = payload.get("sub")
        role = payload.get("role", "client")
        if isinstance(session, Session):
            user = session.get(User, UUID(str(user_id)))
            if not user or not user.is_active:
                return None
            role = user.role
        return {"id": user_id, "role": role}
    except (JWTError, ValueError, TypeError):
        return None


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    session: Session = Depends(get_session),
) -> dict:
    """
    Validate access JWT token, check active status in DB, and return user data (id, role).
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = _decode_access_payload(token)
        user_id: str = payload.get("sub")
        role = payload.get("role", "client")

        if isinstance(session, Session):
            user = _ensure_user_active(session, user_id)
            role = user.role

        return {
            "id": user_id,
            "role": role,
        }

    except JWTError:
        raise credentials_exception


def require_roles(*allowed_roles: str):
    """
    Factory validation for exact roles + active user verification against DB.
    """
    async def role_checker(
        token: str = Depends(oauth2_scheme),
        session: Session = Depends(get_session),
    ) -> dict:
        try:
            payload = _decode_access_payload(token)
            user_id = payload.get("sub")
            user_role = payload.get("role", "client")

            if isinstance(session, Session):
                user = _ensure_user_active(session, user_id)
                user_role = user.role

            if user_role not in allowed_roles and user_role != "admin":
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Acceso denegado. Se requiere rol: {', '.join(allowed_roles)}",
                )

            return {"id": user_id, "role": user_role}

        except JWTError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token",
            )

    return role_checker


# Utilities
def get_user_id(current_user: dict = Depends(get_current_user)) -> str:
    return current_user["id"]


def decode_token(token: str) -> dict:
    """Decode an access JWT token and return payload. Used for WebSocket auth."""
    try:
        return _decode_access_payload(token)
    except JWTError:
        raise ValueError("Invalid token")