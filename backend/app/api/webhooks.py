"""
Webhook receiver — SaaS Vertical (Factus/DIAN) & Traccar GPS events
"""
from datetime import datetime, timedelta
import logging
import secrets
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from sqlmodel import Session, select

from app.core.config import settings
from app.core.database import get_session
from app.core.websocket_manager import ws_manager
from app.models.gps import GpsDevice, GpsDeviceStatus
from app.models.payment import Payment
from app.schemas.notification import NotificationCreate
from app.services.gps_live_cache import gps_live_cache
from app.services.notification_service import NotificationService
from app.services.traccar_service import normalize_traccar_telemetry

logger = logging.getLogger(__name__)

router = APIRouter()


def _verify_traccar_secret(x_traccar_secret: str | None, secret: str | None) -> None:
    expected = (settings.TRACCAR_WEBHOOK_SECRET or "").strip()
    provided = (x_traccar_secret or secret or "").strip()
    if not expected or not secrets.compare_digest(provided, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Traccar webhook secret",
        )


@router.post("/traccar/positions")
async def receive_traccar_position(
    request: Request,
    x_traccar_secret: str | None = Header(default=None, alias="X-Traccar-Secret"),
    secret: str | None = Query(default=None),
    session: Session = Depends(get_session),
):
    """
    Webhook de alta concurrencia desde Traccar (forward.url).
    Actualiza RAM en <0.2ms, emite por WebSocket solo a usuarios conectados
    y escribe de inmediato únicamente en primera señal o cambios críticos.
    """
    _verify_traccar_secret(x_traccar_secret, secret)
    try:
        payload = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON")

    device_payload = payload.get("device") or {}
    position_payload = payload.get("position") or payload
    unique_id = str(
        device_payload.get("uniqueId")
        or payload.get("uniqueId")
        or position_payload.get("deviceUniqueId")
        or ""
    ).strip()

    if not unique_id:
        return {"status": "ignored", "reason": "missing_unique_id"}

    dev = session.exec(
        select(GpsDevice).where(GpsDevice.traccar_unique_id == unique_id)
    ).first()
    if not dev:
        return {"status": "ignored_unregistered", "unique_id": unique_id}

    normalized = normalize_traccar_telemetry(position_payload, device_payload)
    cache_res = gps_live_cache.update_from_webhook(unique_id, normalized)

    now = datetime.utcnow()
    needs_immediate_flush = (
        dev.status in (GpsDeviceStatus.registered.value, GpsDeviceStatus.gprs_connected.value)
        or cache_res["ignition_changed"]
        or cache_res["power_cut_triggered"]
    )

    if needs_immediate_flush:
        if normalized["lat"] is not None and normalized["lng"] is not None:
            dev.last_lat = normalized["lat"]
            dev.last_lng = normalized["lng"]
        dev.last_speed_kmh = normalized["speed_kmh"]
        dev.last_course = normalized["course"]
        dev.ignition = normalized["ignition"]
        dev.engine_blocked = normalized["engine_blocked"]
        if normalized["battery_level"] is not None:
            dev.battery_level = normalized["battery_level"]
        if normalized["power_voltage"] is not None:
            dev.power_voltage = normalized["power_voltage"]
        if normalized["gsm_signal"] is not None:
            dev.gsm_signal = normalized["gsm_signal"]
        dev.power_cut_alert = normalized["power_cut_alert"]
        dev.last_seen_at = now
        dev.updated_at = now

        if dev.status == GpsDeviceStatus.registered.value and not normalized["valid"]:
            dev.status = GpsDeviceStatus.gprs_connected.value
        elif normalized["valid"] and dev.status in (
            GpsDeviceStatus.registered.value,
            GpsDeviceStatus.gprs_connected.value,
        ):
            if not dev.installed_at:
                dev.installed_at = now
            dev.status = (
                GpsDeviceStatus.active.value
                if dev.owner_id
                else GpsDeviceStatus.gps_fixed.value
            )

        if device_payload.get("id") and not dev.traccar_device_id:
            dev.traccar_device_id = int(device_payload["id"])

        session.add(dev)
        session.commit()
        session.refresh(dev)
        gps_live_cache.dirty_unique_ids.discard(unique_id)

    ws_payload = {
        "type": "gps_position",
        "data": {
            "device_id": str(dev.id),
            "plate": dev.plate,
            "alias": dev.alias,
            "status": dev.status,
            **normalized,
        },
    }

    if dev.owner_id and str(dev.owner_id) in ws_manager.user_connections:
        await ws_manager.send_to_user(str(dev.owner_id), ws_payload)

    # El técnico solo recibe ubicación en vivo durante la instalación o las primeras 24h
    within_24h = dev.installed_at is None or (now - dev.installed_at) <= timedelta(hours=24)
    if within_24h and str(dev.installer_id) in ws_manager.user_connections:
        await ws_manager.send_to_user(str(dev.installer_id), ws_payload)

    if cache_res["power_cut_triggered"] and dev.owner_id:
        try:
            await NotificationService.create_notification(
                session=session,
                data=NotificationCreate(
                    user_id=dev.owner_id,
                    title=f"⚠️ Alerta de batería en {dev.plate}",
                    message="Se detectó posible desconexión de batería o alimentación en tu vehículo.",
                    notification_type="gps_alert",
                ),
            )
        except Exception as notif_err:
            logger.warning(f"GPS power cut notification failed: {notif_err}")

    return {"status": "ok", "device_id": str(dev.id), "device_status": dev.status}


@router.post("/traccar/events")
async def receive_traccar_event(
    request: Request,
    x_traccar_secret: str | None = Header(default=None, alias="X-Traccar-Secret"),
    secret: str | None = Query(default=None),
    session: Session = Depends(get_session),
):
    """Recibe eventos/alertas de Traccar (geocercas, exceso velocidad, pánico, corte energía)."""
    _verify_traccar_secret(x_traccar_secret, secret)
    try:
        payload = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON")

    event = payload.get("event") or {}
    device_payload = payload.get("device") or {}
    unique_id = str(device_payload.get("uniqueId") or payload.get("uniqueId") or "").strip()
    event_type = str(event.get("type") or "")

    if not unique_id:
        return {"status": "ignored"}

    dev = session.exec(
        select(GpsDevice).where(GpsDevice.traccar_unique_id == unique_id)
    ).first()
    if not dev or not dev.owner_id:
        return {"status": "ignored_unassigned"}

    critical_map = {
        "geofenceExit": ("🚨 Salida de geocerca", f"{dev.plate} salió de una zona segura."),
        "geofenceEnter": ("📍 Entrada a geocerca", f"{dev.plate} ingresó a una zona configurada."),
        "deviceOverspeed": ("⚡ Exceso de velocidad", f"{dev.plate} superó el límite de velocidad."),
        "alarm": ("🚨 Alerta de seguridad", f"Alarma activada en {dev.plate}."),
        "ignitionOn": ("🔑 Vehículo encendido", f"Se encendió el motor de {dev.plate}."),
    }
    if event_type in critical_map:
        title, message = critical_map[event_type]
        try:
            await NotificationService.create_notification(
                session=session,
                data=NotificationCreate(
                    user_id=dev.owner_id,
                    title=title,
                    message=message,
                    notification_type="gps_alert",
                ),
            )
        except Exception as e:
            logger.warning(f"Failed creating GPS event notification: {e}")

    return {"status": "processed", "event_type": event_type}

@router.post("/sas-vertical")
async def receive_sas_webhook(
    request: Request,
    x_sas_webhook_secret: str | None = Header(default=None, alias="X-SAS-Webhook-Secret"),
    x_sas_signature: str | None = Header(default=None, alias="X-SAS-Signature"),
):
    """
    Receives incoming webhook events from SaaS Vertical (DIAN status, WhatsApp messages).
    """
    expected = (settings.SAS_WEBHOOK_SECRET or "").strip()
    raw_secret = (
        x_sas_webhook_secret
        if isinstance(x_sas_webhook_secret, str)
        else request.headers.get("x-sas-webhook-secret")
    )
    raw_sig = (
        x_sas_signature
        if isinstance(x_sas_signature, str)
        else request.headers.get("x-sas-signature")
    )
    provided = (raw_secret or raw_sig or "").strip()
    if not expected or not secrets.compare_digest(provided, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid SAS webhook secret",
        )

    try:
        payload = await request.json()
    except Exception:
        logger.warning("Invalid JSON received in webhook")
        return {"status": "error", "message": "Invalid JSON"}

    event_type = payload.get("event")
    logger.info(f"Received SaaS webhook event: {event_type}")
    
    if event_type == "invoice.status_updated":
        invoice_number = payload.get("invoice_number")
        new_status = payload.get("status")
        cufe = payload.get("cufe")
        qr_url = payload.get("qr_url")
        pdf_url = payload.get("pdf_url")
        logger.info(
            f"Factura {invoice_number} status updated to {new_status}, CUFE: {cufe}"
        )

        # Update payment record with latest DIAN data
        try:
            from app.core.database import engine
            from sqlmodel import Session as SqlSession
            with SqlSession(engine) as session:
                if invoice_number:
                    payment = session.exec(
                        select(Payment).where(
                            Payment.invoice_number == invoice_number
                        )
                    ).first()
                    if payment:
                        if new_status:
                            payment.dian_status = new_status
                        if cufe:
                            payment.cufe = cufe
                        if isinstance(qr_url, str) and qr_url.startswith("https://"):
                            payment.qr_url = qr_url
                        if isinstance(pdf_url, str) and pdf_url.startswith("https://"):
                            payment.pdf_url = pdf_url
                        session.add(payment)
                        session.commit()
                        logger.info(
                            f"Payment {payment.id} updated with DIAN webhook data"
                        )
                    else:
                        logger.warning(
                            f"No payment found for invoice_number={invoice_number}"
                        )
        except Exception as e:
            logger.error(f"Error updating payment from DIAN webhook: {e}")
        
    elif event_type == "whatsapp.message_received":
        phone = payload.get("phone")
        text = payload.get("text")
        intent = payload.get("intent")
        logger.info(f"WhatsApp message from {phone}: {text} (Intent: {intent})")
        # TODO: Create a support ticket or notify a technician
        
    else:
        logger.warning(f"Unhandled webhook event type: {event_type}")

    return {"status": "received"}
