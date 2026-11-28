import ipaddress
import logging
import socket
from urllib.parse import urlparse
import httpx
import asyncio
import json
from typing import List
from sqlmodel import Session, select
from app.core.database import engine
from app.models.push_token import PushToken
from app.core.config import settings

logger = logging.getLogger(__name__)

_ALLOWED_PUSH_HOST_SUFFIXES = (
    "fcm.googleapis.com",
    "android.googleapis.com",
    "updates.push.services.mozilla.com",
    "push.services.mozilla.com",
    "notify.windows.com",
    "web.push.apple.com",
)


def _is_public_ip(ip_str: str) -> bool:
    ip = ipaddress.ip_address(ip_str)
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
    return not (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_reserved
        or ip.is_multicast
        or ip.is_unspecified
    )


def validate_web_push_subscription(raw_token: str) -> dict:
    """
    Valida suscripción Web Push contra SSRF antes de guardar o despachar.
    Requiere HTTPS, sin credenciales embebidas ni IPs/hosts internos o de metadata.
    """
    try:
        sub_info = json.loads(raw_token)
    except Exception as exc:
        raise ValueError("Suscripción Web Push inválida: JSON malformado") from exc

    if not isinstance(sub_info, dict):
        raise ValueError("Suscripción Web Push inválida")

    endpoint = sub_info.get("endpoint")
    keys = sub_info.get("keys")
    if not isinstance(endpoint, str) or not endpoint.strip():
        raise ValueError("Suscripción Web Push sin endpoint")
    if not isinstance(keys, dict) or not keys.get("p256dh") or not keys.get("auth"):
        raise ValueError("Suscripción Web Push sin llaves de cifrado válidas")

    parsed = urlparse(endpoint.strip())
    if parsed.scheme.lower() != "https" or not parsed.hostname:
        raise ValueError("El endpoint Web Push debe usar HTTPS con host válido")
    if parsed.username is not None or parsed.password is not None:
        raise ValueError("El endpoint Web Push no puede incluir credenciales en la URL")

    host = parsed.hostname.lower().rstrip(".")
    if host == "localhost" or host.endswith((".local", ".internal", ".localhost")):
        raise ValueError("Endpoint Web Push apunta a un dominio interno no permitido")

    # Si el host es IP literal, bloquear cualquier rango privado/loopback/link-local/metadata
    try:
        if not _is_public_ip(host):
            raise ValueError("Endpoint Web Push apunta a una dirección IP interna o restringida")
        return sub_info
    except ValueError as err:
        # Si ya rechazamos IP restringida, propagar; si no era IP literal, continuar validación DNS/allowlist
        if "restringida" in str(err):
            raise

    if any(host == suffix or host.endswith(f".{suffix}") for suffix in _ALLOWED_PUSH_HOST_SUFFIXES):
        return sub_info

    # Para otros dominios HTTPS, exigir resolución DNS a IPs exclusivamente públicas
    try:
        addr_info = socket.getaddrinfo(host, parsed.port or 443, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise ValueError("No se pudo resolver el host del endpoint Web Push") from exc

    resolved_ips = {item[4][0].split("%", 1)[0] for item in addr_info if item and item[4]}
    if not resolved_ips or any(not _is_public_ip(ip) for ip in resolved_ips):
        raise ValueError("El endpoint Web Push resuelve a una IP interna no permitida")

    return sub_info

class PushNotificationService:
    """
    Servicio de notificaciones Push unificado.
    Maneja el envío a través de Expo (App Nativa) y Web Push (PWA/Web).
    """
    
    @staticmethod
    def get_user_tokens(user_id: str) -> List[PushToken]:
        import uuid
        try:
            user_uuid = uuid.UUID(user_id)
        except ValueError:
            return []
            
        with Session(engine) as session:
            tokens = session.exec(
                select(PushToken).where(PushToken.user_id == user_uuid).where(PushToken.is_active)
            ).all()
            return tokens

    @staticmethod
    def deactivate_token(token_id: any):
        """Desactiva un token en la base de datos de forma síncrona"""
        try:
            with Session(engine) as session:
                invalid_token = session.get(PushToken, token_id)
                if invalid_token:
                    invalid_token.is_active = False
                    session.add(invalid_token)
                    session.commit()
                    logger.info(f"[PushService] Token {token_id} desactivado automáticamente")
        except Exception as e:
            logger.error(f"[PushService] Error desactivando token {token_id}: {e}")

    async def _send_single_push(self, push_token: PushToken, title: str, body: str, data: dict):
        """Maneja el envío individual a un dispositivo específico"""
        if push_token.platform == "expo":
            try:
                expo_payload = {
                    "to": push_token.token,
                    "title": title,
                    "body": body,
                    "data": data or {},
                    "sound": "default",
                    "channelId": "services",
                    "priority": "high",           # Critical for background delivery
                    "badge": 1,
                    "_displayInForeground": True,  # Show even if app is open
                }
                async with httpx.AsyncClient() as client:
                    response = await client.post(
                        "https://exp.host/--/api/v2/push/send",
                        json=expo_payload,
                        timeout=10.0
                    )
                
                if response.status_code == 200:
                    res_json = response.json()
                    # Expo puede devolver 'data' como una lista de tickets
                    data_out = res_json.get("data", [])
                    status_data = data_out[0] if isinstance(data_out, list) and len(data_out) > 0 else data_out
                    
                    if isinstance(status_data, dict) and status_data.get("status") == "error":
                        error_code = status_data.get("details", {}).get("error")
                        if error_code in ["DeviceNotRegistered", "InvalidTicket", "InvalidCredentials"]:
                            logger.warning(f"[PushService] Expo token inválido ({error_code}), desactivando...")
                            self.deactivate_token(push_token.id)
                        return False
                    return True
                else:
                    logger.warning(f"[PushService] Fallo Expo API ({response.status_code}): {response.text}")
                    return False
            except Exception as e:
                logger.error(f"[PushService] Error en Expo push: {e}")
                return False
                
        elif push_token.platform in ["web_push", "pwa_ios", "pwa_android"]:
            try:
                from pywebpush import webpush

                sub_info = validate_web_push_subscription(push_token.token)
                payload = json.dumps({
                    "title": title,
                    "message": body,
                    **(data if data else {})
                })

                # webpush es síncrono y bloqueante, lo ejecutamos en un thread con timeout explícito
                def _dispatch_webpush():
                    webpush(
                        subscription_info=sub_info,
                        data=payload,
                        vapid_private_key=settings.VAPID_PRIVATE_KEY,
                        vapid_claims={"sub": settings.VAPID_SUBJECT},
                        timeout=5,
                    )

                try:
                    loop = asyncio.get_running_loop()
                except RuntimeError:
                    loop = None

                if loop is not None:
                    await loop.run_in_executor(None, _dispatch_webpush)
                else:
                    _dispatch_webpush()
                return True
            except Exception as e:
                err_str = str(e)
                logger.error(f"[PushService] Web push error para {push_token.id}: {err_str}")
                if "410 Gone" in err_str or "404 Not Found" in err_str:
                    self.deactivate_token(push_token.id)
                return False
        
        return False

    @staticmethod
    async def send_push_notification(user_id: str, title: str, body: str, data: dict = None):
        """
        Envía una notificación push a todos los tokens activos del usuario en paralelo.
        """
        service = PushNotificationService()
        tokens = service.get_user_tokens(user_id)
        
        if not tokens:
            return False
            
        # Crear tareas para envío en paralelo
        tasks = [service._send_single_push(token, title, body, data) for token in tokens]
        results = await asyncio.gather(*tasks)
        
        success_count = sum(1 for r in results if r)
        if success_count > 0:
            logger.info(f"[PushService] Notificación enviada a {success_count}/{len(tokens)} dispositivos del usuario {user_id}")
            
        return success_count > 0

push_service = PushNotificationService()
