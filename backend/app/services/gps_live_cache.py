"""
Caché en RAM + Bulk Flush hacia PostgreSQL para telemetría GPS de alta concurrencia.
Evita saturar la BD principal con 150+ escrituras/s cuando miles de GPS reportan a la vez.
"""
from datetime import datetime
import logging
from typing import Any, Dict, Optional, Set
from sqlmodel import Session, select

from app.models.gps import GpsDevice

logger = logging.getLogger(__name__)


class GpsLiveStateCache:
    """Almacena la última telemetría por uniqueId de Traccar y programa escrituras por lotes."""

    def __init__(self) -> None:
        self.states: Dict[str, Dict[str, Any]] = {}
        self.dirty_unique_ids: Set[str] = set()

    def update_from_webhook(self, unique_id: str, normalized: Dict[str, Any]) -> Dict[str, Any]:
        """Actualiza estado en RAM en O(1) y detecta cambios críticos (ignición / corte energía)."""
        prev = self.states.get(unique_id) or {}
        now = datetime.utcnow()
        ignition_changed = prev.get("ignition") != normalized.get("ignition")
        power_cut_triggered = bool(normalized.get("power_cut_alert")) and not bool(prev.get("power_cut_alert"))

        entry = {
            **normalized,
            "unique_id": unique_id,
            "server_received_at": now,
        }
        self.states[unique_id] = entry
        self.dirty_unique_ids.add(unique_id)

        return {
            "entry": entry,
            "ignition_changed": ignition_changed,
            "power_cut_triggered": power_cut_triggered,
        }

    def get_state(self, unique_id: str) -> Optional[Dict[str, Any]]:
        return self.states.get(unique_id)

    def flush_dirty_to_db(self, session: Session) -> int:
        """Consolida en un solo lote las posiciones modificadas hacia PostgreSQL."""
        if not self.dirty_unique_ids:
            return 0

        batch_ids = list(self.dirty_unique_ids)
        self.dirty_unique_ids.clear()

        devices = session.exec(
            select(GpsDevice).where(GpsDevice.traccar_unique_id.in_(batch_ids))
        ).all()

        updated_count = 0
        now = datetime.utcnow()
        for dev in devices:
            state = self.states.get(dev.traccar_unique_id)
            if not state:
                continue
            if state.get("lat") is not None and state.get("lng") is not None:
                dev.last_lat = state["lat"]
                dev.last_lng = state["lng"]
            dev.last_speed_kmh = state.get("speed_kmh", dev.last_speed_kmh)
            dev.last_course = state.get("course", dev.last_course)
            dev.ignition = bool(state.get("ignition", dev.ignition))
            dev.engine_blocked = bool(state.get("engine_blocked", dev.engine_blocked))
            if state.get("battery_level") is not None:
                dev.battery_level = state["battery_level"]
            if state.get("power_voltage") is not None:
                dev.power_voltage = state["power_voltage"]
            if state.get("gsm_signal") is not None:
                dev.gsm_signal = state["gsm_signal"]
            dev.power_cut_alert = bool(state.get("power_cut_alert", False))
            dev.last_seen_at = state.get("server_received_at") or now
            dev.updated_at = now
            session.add(dev)
            updated_count += 1

        if updated_count > 0:
            session.commit()
        return updated_count


gps_live_cache = GpsLiveStateCache()
