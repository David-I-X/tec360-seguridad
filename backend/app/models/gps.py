"""
Modelos de dominio para Tec360 GPS (Traccar sobre Perla + Suscripciones + SIMs).
"""
from datetime import datetime
from enum import Enum
from typing import Optional
from uuid import UUID, uuid4
from sqlmodel import Field, SQLModel


class IdFormatRule(str, Enum):
    """Regla para calcular el uniqueId que espera Traccar desde el IMEI de 15 dígitos."""
    full_15 = "full_15"
    sinotrack_10 = "sinotrack_10"
    last_11 = "last_11"
    last_12 = "last_12"
    custom = "custom"


class GpsDeviceStatus(str, Enum):
    """Ciclo de vida del equipo GPS instalado."""
    registered = "registered"
    gprs_connected = "gprs_connected"
    gps_fixed = "gps_fixed"
    active = "active"
    grace_period = "grace_period"
    suspended = "suspended"
    sim_expired = "sim_expired"


class SimCardStatus(str, Enum):
    """Estado de la línea SIM instalada en el GPS."""
    active = "active"
    pending_recharge = "pending_recharge"
    suspended = "suspended"
    operator_cancelled_risk = "operator_cancelled_risk"


class SimRechargeStatus(str, Enum):
    """Estado de una orden de recarga de SIM."""
    pending = "pending"
    completed = "completed"
    failed = "failed"


class SimRechargeProviderType(str, Enum):
    """Canal utilizado para recargar la SIM."""
    initial_tech = "initial_tech"
    manual_admin = "manual_admin"
    aggregator_api = "aggregator_api"


class GpsSubscriptionStatus(str, Enum):
    """Estado de un ciclo de suscripción GPS."""
    active = "active"
    grace_period = "grace_period"
    expired = "expired"
    cancelled = "cancelled"


def compute_traccar_unique_id(imei_raw: str, rule: str) -> str:
    """
    Calcula el uniqueId exacto que transmite el protocolo hacia Traccar
    a partir del IMEI escaneado (15 dígitos).
    """
    digits = "".join(ch for ch in str(imei_raw or "") if ch.isdigit())
    if not digits:
        return str(imei_raw or "").strip()

    normalized_rule = rule.value if hasattr(rule, "value") else str(rule or IdFormatRule.full_15.value)

    if normalized_rule == IdFormatRule.sinotrack_10.value:
        # Sinotrack (protocolo H02) recorta los primeros 4 dígitos y el dígito verificador final -> 10 centrales.
        if len(digits) == 15:
            return digits[4:14]
        if len(digits) >= 10:
            return digits[-10:]
        return digits
    if normalized_rule == IdFormatRule.last_11.value:
        return digits[-11:] if len(digits) >= 11 else digits
    if normalized_rule == IdFormatRule.last_12.value:
        return digits[-12:] if len(digits) >= 12 else digits
    return digits


class GpsDeviceModel(SQLModel, table=True):
    """Catálogo de modelos y perfiles genéricos de hardware GPS homologados."""
    __tablename__ = "gps_device_models"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    brand: str = Field(max_length=80, index=True)
    model: str = Field(max_length=100, index=True)
    traccar_protocol: str = Field(max_length=40, index=True)
    port: int = Field(index=True)
    network_type: str = Field(default="4G", max_length=16)  # 2G / 4G
    id_format_rule: str = Field(default=IdFormatRule.full_15.value, max_length=32)
    default_device_password: str = Field(default="123456", max_length=32)
    supports_dns: bool = Field(default=True)
    sms_setup_templates: str = Field(default="[]")  # JSON: [{"step": 1, "title": "...", "cmd": "..."}]
    cmd_engine_stop_sms: str = Field(default="RELAY,1#", max_length=120)
    cmd_engine_resume_sms: str = Field(default="RELAY,0#", max_length=120)
    traccar_stop_type: str = Field(default="engineStop", max_length=40)
    traccar_resume_type: str = Field(default="engineResume", max_length=40)
    is_generic: bool = Field(default=False)
    is_active: bool = Field(default=True, index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class SimPlan(SQLModel, table=True):
    """Catálogo abierto de operadores y paquetes de datos M2M/prepago homologados."""
    __tablename__ = "gps_sim_plans"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    operator: str = Field(max_length=50, index=True)
    package_name: str = Field(max_length=120)
    recharge_cost_cop: float = Field(ge=0.0)
    validity_days: int = Field(default=30, ge=1)
    apn: str = Field(max_length=120)
    apn_user: str = Field(default="", max_length=60)
    apn_pass: str = Field(default="", max_length=60)
    is_active: bool = Field(default=True, index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class SimCard(SQLModel, table=True):
    """Línea SIM instalada en un equipo GPS (titular = cliente final)."""
    __tablename__ = "gps_sim_cards"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    iccid: str = Field(max_length=32, unique=True, index=True)
    phone_number: str = Field(max_length=32, index=True)
    sim_plan_id: UUID = Field(foreign_key="gps_sim_plans.id", index=True)
    holder_name: str = Field(max_length=160)
    holder_document: str = Field(max_length=40, index=True)
    status: str = Field(default=SimCardStatus.active.value, max_length=32, index=True)
    last_recharged_at: Optional[datetime] = Field(default=None)
    next_recharge_due_at: Optional[datetime] = Field(default=None, index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class SimRecharge(SQLModel, table=True):
    """Cola operativa e historial de recargas de SIM."""
    __tablename__ = "gps_sim_recharges"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    sim_card_id: UUID = Field(foreign_key="gps_sim_cards.id", index=True)
    subscription_id: Optional[UUID] = Field(default=None, index=True)
    amount_cop: float = Field(ge=0.0)
    provider: str = Field(default=SimRechargeProviderType.manual_admin.value, max_length=32)
    status: str = Field(default=SimRechargeStatus.pending.value, max_length=32, index=True)
    completed_by_id: Optional[UUID] = Field(default=None, foreign_key="users.id")
    external_reference: Optional[str] = Field(default=None, max_length=120)
    notes: Optional[str] = Field(default=None, max_length=255)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    completed_at: Optional[datetime] = Field(default=None)


class GpsDevice(SQLModel, table=True):
    """Dispositivo GPS físico vinculado a un vehículo, cliente, técnico y SIM."""
    __tablename__ = "gps_devices"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    imei_raw: str = Field(max_length=32, unique=True, index=True)
    traccar_unique_id: str = Field(max_length=32, unique=True, index=True)
    traccar_device_id: Optional[int] = Field(default=None, index=True)
    device_password: str = Field(default="123456", max_length=32)
    plate: str = Field(max_length=24, index=True)
    alias: str = Field(max_length=120)
    vehicle_type: str = Field(default="motorcycle", max_length=32)
    model_id: UUID = Field(foreign_key="gps_device_models.id", index=True)
    sim_card_id: UUID = Field(foreign_key="gps_sim_cards.id", index=True)
    owner_id: Optional[UUID] = Field(default=None, foreign_key="users.id", index=True)
    installer_id: UUID = Field(foreign_key="users.id", index=True)
    organization_id: Optional[UUID] = Field(default=None, foreign_key="organizations.id", index=True)
    service_id: Optional[UUID] = Field(default=None, foreign_key="services.id", index=True)
    status: str = Field(default=GpsDeviceStatus.registered.value, max_length=32, index=True)

    # Caché de telemetría normalizada
    last_lat: Optional[float] = Field(default=None)
    last_lng: Optional[float] = Field(default=None)
    last_speed_kmh: float = Field(default=0.0)
    last_course: float = Field(default=0.0)
    ignition: bool = Field(default=False)
    engine_blocked: bool = Field(default=False)
    battery_level: Optional[int] = Field(default=None)
    power_voltage: Optional[float] = Field(default=None)
    gsm_signal: Optional[int] = Field(default=None)
    power_cut_alert: bool = Field(default=False)
    last_seen_at: Optional[datetime] = Field(default=None, index=True)

    installed_at: Optional[datetime] = Field(default=None)
    suspended_at: Optional[datetime] = Field(default=None)
    referral_bonus_paid: bool = Field(default=False)
    emergency_share_token: Optional[str] = Field(default=None, max_length=64, index=True)
    emergency_share_expires_at: Optional[datetime] = Field(default=None)

    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class GpsPlan(SQLModel, table=True):
    """Planes de suscripción GPS (mensual, trimestral, anual)."""
    __tablename__ = "gps_plans"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    code: str = Field(max_length=32, unique=True, index=True)
    name: str = Field(max_length=100)
    months: int = Field(default=1, ge=1)
    tec360_margin_cop: float = Field(ge=0.0)
    discount_pct: float = Field(default=0.0, ge=0.0)
    is_active: bool = Field(default=True, index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class GpsSubscription(SQLModel, table=True):
    """Período de suscripción asociado a un GpsDevice."""
    __tablename__ = "gps_subscriptions"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    device_id: UUID = Field(foreign_key="gps_devices.id", index=True)
    plan_id: Optional[UUID] = Field(default=None, foreign_key="gps_plans.id")
    is_first_month: bool = Field(default=False)
    sim_cost_cop: float = Field(ge=0.0)
    tec360_margin_cop: float = Field(ge=0.0)
    wompi_fee_estimate_cop: float = Field(default=0.0, ge=0.0)
    total_cop: float = Field(ge=0.0)
    starts_at: datetime = Field(default_factory=datetime.utcnow)
    expires_at: datetime = Field(index=True)
    grace_ends_at: datetime = Field(index=True)
    status: str = Field(default=GpsSubscriptionStatus.active.value, max_length=32, index=True)
    payment_reference: Optional[str] = Field(default=None, max_length=120, index=True)
    reminder_7d_sent: bool = Field(default=False)
    reminder_3d_sent: bool = Field(default=False)
    reminder_1d_sent: bool = Field(default=False)
    sim_risk_alert_sent: bool = Field(default=False)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class GpsClaimInvite(SQLModel, table=True):
    """Código de invitación para asociar un GPS instalado a un cliente propio del técnico (Camino B/C)."""
    __tablename__ = "gps_claim_invites"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    device_id: UUID = Field(foreign_key="gps_devices.id", index=True)
    client_phone: str = Field(max_length=32, index=True)
    client_name: str = Field(max_length=160)
    client_document: str = Field(max_length=40)
    claim_code: str = Field(max_length=16, unique=True, index=True)
    is_claimed: bool = Field(default=False, index=True)
    expires_at: datetime
    claimed_at: Optional[datetime] = Field(default=None)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class GpsCommandLog(SQLModel, table=True):
    """Auditoría de comandos enviados a los GPS (corte/restauración GPRS y fallback SMS)."""
    __tablename__ = "gps_command_logs"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    device_id: UUID = Field(foreign_key="gps_devices.id", index=True)
    user_id: UUID = Field(foreign_key="users.id", index=True)
    command_type: str = Field(max_length=40)
    channel: str = Field(max_length=32)  # gprs | sms_fallback
    payload_sent: str = Field(max_length=255)
    status: str = Field(default="sent", max_length=32)
    created_at: datetime = Field(default_factory=datetime.utcnow)
