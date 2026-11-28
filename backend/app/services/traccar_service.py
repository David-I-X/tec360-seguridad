"""
Cliente asíncrono hacia Traccar REST API (Instancia Perla) + Normalizador de telemetría
y simplificador de polilíneas para recorridos fluidos.
"""
from datetime import datetime
import logging
from typing import Any, Dict, List, Optional
import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)


def normalize_traccar_telemetry(
    position: Optional[Dict[str, Any]],
    device_payload: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Traduce paquetes heterogéneos (GT06, Coban, Sinotrack, Teltonika, Suntech, etc.)
    a un esquema uniforme para Tec360.
    Nota: Traccar entrega `speed` en nudos (knots); aquí se convierte a km/h.
    """
    pos = position or {}
    attrs = pos.get("attributes") or {}
    if not isinstance(attrs, dict):
        attrs = {}

    raw_speed_knots = pos.get("speed") or 0.0
    try:
        speed_kmh = round(float(raw_speed_knots) * 1.852, 1)
    except (TypeError, ValueError):
        speed_kmh = 0.0

    power_raw = attrs.get("power") if "power" in attrs else attrs.get("adc1")
    try:
        power_voltage = round(float(power_raw), 2) if power_raw is not None else None
    except (TypeError, ValueError):
        power_voltage = None

    if "ignition" in attrs and attrs.get("ignition") is not None:
        ignition = bool(attrs.get("ignition"))
    elif power_voltage is not None and power_voltage >= 13.2:
        ignition = True
    else:
        ignition = bool(attrs.get("motion", False))

    battery_raw = attrs.get("batteryLevel")
    try:
        battery_level = int(float(battery_raw)) if battery_raw is not None else None
    except (TypeError, ValueError):
        battery_level = None

    rssi_raw = attrs.get("rssi")
    try:
        gsm_signal = int(float(rssi_raw)) if rssi_raw is not None else None
    except (TypeError, ValueError):
        gsm_signal = None

    alarm = attrs.get("alarm")
    power_cut_alert = alarm in ("powerCut", "lowPower", "removing")
    engine_blocked = bool(attrs.get("blocked") or attrs.get("out1"))

    try:
        lat = float(pos["latitude"]) if pos.get("latitude") is not None else None
        lng = float(pos["longitude"]) if pos.get("longitude") is not None else None
    except (TypeError, ValueError):
        lat, lng = None, None

    try:
        course = float(pos.get("course") or 0.0)
    except (TypeError, ValueError):
        course = 0.0

    valid = bool(pos.get("valid", False))
    fix_time = pos.get("fixTime") or pos.get("deviceTime") or pos.get("serverTime")

    return {
        "lat": lat,
        "lng": lng,
        "speed_kmh": speed_kmh,
        "course": course,
        "valid": valid,
        "ignition": ignition,
        "engine_blocked": engine_blocked,
        "battery_level": battery_level,
        "power_voltage": power_voltage,
        "gsm_signal": gsm_signal,
        "power_cut_alert": power_cut_alert,
        "alarm": alarm,
        "fix_time": fix_time,
        "device_status": (device_payload or {}).get("status"),
    }


def simplify_polyline(points: List[Dict[str, Any]], max_points: int = 500) -> List[Dict[str, Any]]:
    """
    Reduce recorridos largos a <= max_points preservando inicio, fin y giros clave
    para que el mapa en móvil/web renderice a 60 FPS sin congelamientos.
    """
    n = len(points)
    if n <= max_points or max_points < 3:
        return points

    key_indices = {0, n - 1}
    prev_course = float(points[0].get("course") or 0.0)
    for idx in range(1, n - 1):
        curr_course = float(points[idx].get("course") or 0.0)
        diff = abs(curr_course - prev_course)
        if diff > 180:
            diff = 360 - diff
        if diff >= 30:
            key_indices.add(idx)
            prev_course = curr_course

    if len(key_indices) >= max_points:
        sorted_keys = sorted(key_indices)
        step = len(sorted_keys) / max_points
        chosen = [sorted_keys[int(i * step)] for i in range(max_points - 1)] + [n - 1]
        return [points[i] for i in dict.fromkeys(chosen)]

    step = (n - 1) / (max_points - 1)
    sampled = {min(n - 1, int(round(i * step))) for i in range(max_points)}
    combined = sorted(key_indices | sampled)
    if len(combined) > max_points:
        ratio = len(combined) / max_points
        combined = [combined[int(i * ratio)] for i in range(max_points - 1)] + [n - 1]
    return [points[i] for i in dict.fromkeys(combined)]


class TraccarService:
    """Cliente REST asíncrono para Traccar Server."""

    def __init__(self) -> None:
        self.base_url = settings.TRACCAR_URL.rstrip("/")

    def _auth_kwargs(self) -> Dict[str, Any]:
        if settings.TRACCAR_API_TOKEN:
            return {"headers": {"Authorization": f"Bearer {settings.TRACCAR_API_TOKEN}"}}
        return {"auth": (settings.TRACCAR_USER, settings.TRACCAR_PASSWORD)}

    async def _request(self, method: str, path: str, **kwargs: Any) -> Optional[Any]:
        url = f"{self.base_url}/api{path}"
        auth_kw = self._auth_kwargs()
        headers = {**auth_kw.pop("headers", {}), **kwargs.pop("headers", {})}
        try:
            async with httpx.AsyncClient(timeout=6.0, **auth_kw) as client:
                resp = await client.request(method, url, headers=headers, **kwargs)
                if resp.status_code >= 400:
                    logger.warning(f"Traccar {method} {path} -> {resp.status_code}: {resp.text[:200]}")
                    return None
                if not resp.content:
                    return True
                return resp.json()
        except Exception as exc:
            logger.warning(f"Traccar unreachable ({method} {path}): {exc}")
            return None

    async def create_or_update_device(
        self,
        name: str,
        unique_id: str,
        disabled: bool = False,
        phone: str = "",
        traccar_device_id: Optional[int] = None,
    ) -> Optional[int]:
        """Crea o actualiza un dispositivo en Traccar y retorna su ID numérico."""
        existing = await self._request("GET", "/devices", params={"uniqueId": unique_id})
        payload = {
            "name": name,
            "uniqueId": unique_id,
            "disabled": disabled,
            "phone": phone,
        }
        if isinstance(existing, list) and existing:
            dev_id = existing[0]["id"]
            payload["id"] = dev_id
            updated = await self._request("PUT", f"/devices/{dev_id}", json=payload)
            return updated["id"] if isinstance(updated, dict) else dev_id

        if traccar_device_id:
            payload["id"] = traccar_device_id
            updated = await self._request("PUT", f"/devices/{traccar_device_id}", json=payload)
            if isinstance(updated, dict):
                return updated["id"]

        created = await self._request("POST", "/devices", json=payload)
        if isinstance(created, dict):
            return created.get("id")
        return None

    async def set_device_disabled(
        self,
        traccar_device_id: Optional[int],
        unique_id: str,
        name: str,
        disabled: bool,
    ) -> bool:
        """Habilita o suspende un equipo en Traccar (control de suscripción)."""
        if not traccar_device_id:
            dev_id = await self.create_or_update_device(name=name, unique_id=unique_id, disabled=disabled)
            return dev_id is not None

        res = await self._request(
            "PUT",
            f"/devices/{traccar_device_id}",
            json={
                "id": traccar_device_id,
                "name": name,
                "uniqueId": unique_id,
                "disabled": disabled,
            },
        )
        return res is not None

    async def send_command(
        self,
        traccar_device_id: Optional[int],
        command_type: str,
        custom_data: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Envía comando GPRS por Traccar (`/commands/send`)."""
        if not traccar_device_id:
            return {"ok": False, "reason": "traccar_device_id_missing"}

        payload: Dict[str, Any] = {
            "deviceId": traccar_device_id,
            "type": command_type,
        }
        if custom_data:
            payload["attributes"] = {"data": custom_data}

        res = await self._request("POST", "/commands/send", json=payload)
        if res is None:
            return {"ok": False, "reason": "traccar_command_failed_or_offline"}
        return {"ok": True, "response": res}

    async def get_positions(
        self,
        traccar_device_id: Optional[int],
        from_dt: datetime,
        to_dt: datetime,
        max_points: int = 500,
    ) -> List[Dict[str, Any]]:
        """Obtiene posiciones históricas y aplica simplificación de polilínea."""
        if not traccar_device_id:
            return []
        raw = await self._request(
            "GET",
            "/positions",
            params={
                "deviceId": traccar_device_id,
                "from": from_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "to": to_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
            },
        )
        if not isinstance(raw, list):
            return []
        normalized = [normalize_traccar_telemetry(p) for p in raw if p.get("latitude") is not None]
        return simplify_polyline(normalized, max_points=max_points)

    async def get_trips(
        self,
        traccar_device_id: Optional[int],
        from_dt: datetime,
        to_dt: datetime,
    ) -> List[Dict[str, Any]]:
        if not traccar_device_id:
            return []
        res = await self._request(
            "GET",
            "/reports/trips",
            params={
                "deviceId": traccar_device_id,
                "from": from_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "to": to_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
            },
            headers={"Accept": "application/json"},
        )
        return res if isinstance(res, list) else []

    async def get_stops(
        self,
        traccar_device_id: Optional[int],
        from_dt: datetime,
        to_dt: datetime,
    ) -> List[Dict[str, Any]]:
        if not traccar_device_id:
            return []
        res = await self._request(
            "GET",
            "/reports/stops",
            params={
                "deviceId": traccar_device_id,
                "from": from_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "to": to_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
            },
            headers={"Accept": "application/json"},
        )
        return res if isinstance(res, list) else []

    async def create_geofence(self, name: str, area_wkt: str, description: str = "") -> Optional[int]:
        res = await self._request(
            "POST",
            "/geofences",
            json={"name": name, "area": area_wkt, "description": description},
        )
        if isinstance(res, dict):
            return res.get("id")
        return None


traccar_service = TraccarService()
