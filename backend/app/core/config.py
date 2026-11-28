"""
Configuración central del backend
Carga variables de entorno y expone configuraciones globales
"""
import os
import sys
from typing import List
from pydantic_settings import BaseSettings
from dotenv import load_dotenv

# Cargar variables del archivo .env
load_dotenv()


class Settings(BaseSettings):
    """
    Configuración de la aplicación usando Pydantic
    Las variables se cargan automáticamente desde .env
    """

    # Información general
    APP_NAME: str = "Tec360 Seguridad API"
    VERSION: str = "1.0.0"
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    DEBUG: bool = os.getenv("DEBUG", "False") == "True"

    # Database (PostgreSQL propio)
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", "postgresql://admin:password123@127.0.0.1:5432/tec360"
    )

    # Seguridad / JWT
    SECRET_KEY: str = os.getenv("SECRET_KEY", "dev-only-secret-change-in-production")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # APIs externas
    GOOGLE_MAPS_API_KEY: str = os.getenv(
        "GOOGLE_MAPS_API_KEY", os.getenv("GOOGLE_API_KEY", "")
    )
    SAS_VERTICAL_API_KEY: str = os.getenv("SAS_VERTICAL_API_KEY", "")
    SAS_BASE_URL: str = os.getenv("SAS_BASE_URL", "http://127.0.0.1:8000/api/v1")
    SAS_WEBHOOK_SECRET: str = os.getenv("SAS_WEBHOOK_SECRET", "")

    # Twilio - SMS/OTP
    TWILIO_ACCOUNT_SID: str = os.getenv("TWILIO_ACCOUNT_SID", "")
    TWILIO_AUTH_TOKEN: str = os.getenv("TWILIO_AUTH_TOKEN", "")
    TWILIO_PHONE_NUMBER: str = os.getenv("TWILIO_PHONE_NUMBER", "")
    SMS_ENABLED: bool = os.getenv("SMS_ENABLED", "false").lower() == "true"

    # Firebase Auth
    FIREBASE_CREDENTIALS_PATH: str = os.getenv(
        "FIREBASE_CREDENTIALS_PATH", "firebase-credentials.json"
    )

    # OTP Settings
    OTP_LENGTH: int = int(os.getenv("OTP_LENGTH", "6"))
    OTP_EXPIRY_MINUTES: int = int(os.getenv("OTP_EXPIRY_MINUTES", "5"))
    OTP_MAX_ATTEMPTS: int = int(os.getenv("OTP_MAX_ATTEMPTS", "3"))
    OTP_RATE_LIMIT_MINUTES: int = int(os.getenv("OTP_RATE_LIMIT_MINUTES", "15"))
    OTP_RATE_LIMIT_MAX: int = int(os.getenv("OTP_RATE_LIMIT_MAX", "5"))

    # Payments (disabled by default until gateway webhooks verified)
    PAYMENTS_ENABLED: bool = os.getenv("PAYMENTS_ENABLED", "false").lower() == "true"
    WOMPI_PUBLIC_KEY: str = os.getenv("WOMPI_PUBLIC_KEY", "")
    WOMPI_PRIVATE_KEY: str = os.getenv("WOMPI_PRIVATE_KEY", "")
    WOMPI_EVENTS_SECRET: str = os.getenv("WOMPI_EVENTS_SECRET", "")
    WOMPI_FIXED_FEE_COP: float = float(os.getenv("WOMPI_FIXED_FEE_COP", "800.0"))
    WOMPI_VARIABLE_RATE: float = float(os.getenv("WOMPI_VARIABLE_RATE", "0.0315"))

    # Traccar / Tec360 GPS Platform (Instancia Perla)
    TRACCAR_URL: str = os.getenv("TRACCAR_URL", "http://10.0.1.56:8082")
    TRACCAR_USER: str = os.getenv("TRACCAR_USER", "admin")
    TRACCAR_PASSWORD: str = os.getenv("TRACCAR_PASSWORD", "admin")
    TRACCAR_API_TOKEN: str = os.getenv("TRACCAR_API_TOKEN", "")
    TRACCAR_WEBHOOK_SECRET: str = os.getenv("TRACCAR_WEBHOOK_SECRET", "")
    TRACCAR_PUBLIC_HOST: str = os.getenv("TRACCAR_PUBLIC_HOST", "gps.tec-360.tech")
    TRACCAR_PUBLIC_IP: str = os.getenv("TRACCAR_PUBLIC_IP", "157.137.224.103")
    GPS_GRACE_DAYS: int = int(os.getenv("GPS_GRACE_DAYS", "5"))
    GPS_SIM_CANCEL_RISK_DAYS: int = int(os.getenv("GPS_SIM_CANCEL_RISK_DAYS", "45"))
    GPS_TECH_REFERRAL_BONUS_COP: float = float(os.getenv("GPS_TECH_REFERRAL_BONUS_COP", "5000.0"))
    GPS_PRO_TECH_MIN_ACTIVE_DEVICES: int = int(os.getenv("GPS_PRO_TECH_MIN_ACTIVE_DEVICES", "20"))
    GPS_PRO_TECH_COMMISSION_RATE: float = float(os.getenv("GPS_PRO_TECH_COMMISSION_RATE", "0.08"))

    # Simulation (field testing)
    SIMULATION_ENABLED: bool = os.getenv("SIMULATION_ENABLED", "false").lower() == "true"

    # Recargas manuales Bre-B + aprobación por Bot de Telegram (costo $0)
    TELEGRAM_BOT_TOKEN: str = os.getenv("TELEGRAM_BOT_TOKEN", "")
    TELEGRAM_ADMIN_CHAT_IDS: str = os.getenv("TELEGRAM_ADMIN_CHAT_IDS", "")  # IDs separados por coma
    TELEGRAM_WEBHOOK_SECRET: str = os.getenv("TELEGRAM_WEBHOOK_SECRET", "")
    TOPUP_PAYEE_KEY: str = os.getenv("TOPUP_PAYEE_KEY", "")  # Llave Bre-B (celular, cédula, correo o @alias)
    TOPUP_PAYEE_NAME: str = os.getenv("TOPUP_PAYEE_NAME", "")
    TOPUP_QR_URL: str = os.getenv("TOPUP_QR_URL", "")  # Imagen del QR Bre-B exportada desde Nequi/Bancolombia
    TOPUP_MIN_AMOUNT: float = float(os.getenv("TOPUP_MIN_AMOUNT", "10000"))
    TOPUP_MAX_AMOUNT: float = float(os.getenv("TOPUP_MAX_AMOUNT", "2000000"))
    TOPUP_RECEIPTS_DIR: str = os.getenv(
        "TOPUP_RECEIPTS_DIR",
        os.path.join(os.getcwd(), "uploads", "_private", "topups")
        if os.name == "nt" or os.getenv("ENVIRONMENT") == "test"
        else "/opt/tec360-seguridad/uploads/_private/topups",
    )

    # VAPID / Web Push
    VAPID_PRIVATE_KEY: str = os.getenv("VAPID_PRIVATE_KEY", "")
    VAPID_SUBJECT: str = os.getenv("VAPID_SUBJECT", "mailto:johan@tec-360.tech")

    # Object Storage (Oracle Cloud Infrastructure / S3-compatible / Local volume)
    STORAGE_BACKEND: str = os.getenv("STORAGE_BACKEND", "local")  # "local", "oci", or "s3"
    OCI_STORAGE_KEY: str = os.getenv("OCI_STORAGE_KEY", os.getenv("S3_ACCESS_KEY", os.getenv("DO_SPACES_KEY", "")))
    OCI_STORAGE_SECRET: str = os.getenv("OCI_STORAGE_SECRET", os.getenv("S3_SECRET_KEY", os.getenv("DO_SPACES_SECRET", "")))
    OCI_STORAGE_REGION: str = os.getenv("OCI_STORAGE_REGION", os.getenv("S3_REGION", "sa-bogota-1"))
    OCI_STORAGE_BUCKET: str = os.getenv("OCI_STORAGE_BUCKET", os.getenv("S3_BUCKET", "tec360-uploads"))
    OCI_STORAGE_ENDPOINT: str = os.getenv("OCI_STORAGE_ENDPOINT", os.getenv("S3_ENDPOINT", ""))  # e.g. https://{namespace}.compat.objectstorage.{region}.oraclecloud.com
    OCI_STORAGE_PUBLIC_URL: str = os.getenv("OCI_STORAGE_PUBLIC_URL", "")  # Optional CDN or public bucket URL

    # CORS - Orígenes permitidos
    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:3000",      # Frontend local
        "http://127.0.0.1:3000",      # Frontend local IP
        "http://192.168.1.1:3000",    # Frontend local Wi-Fi IP
        "http://localhost:5173",      # Vite (alternativa)
        "https://tec-360.tech",       # Web Production
        "https://www.tec-360.tech",   # Web Production www
        "http://157.137.224.103",     # OCI Rose Public IP (HTTP)
        "https://157.137.224.103",    # OCI Rose Public IP (HTTPS)
    ]
    EXTRA_CORS_ORIGINS: str = os.getenv("EXTRA_CORS_ORIGINS", "")

    @property
    def get_cors_origins(self) -> List[str]:
        origins = list(self.ALLOWED_ORIGINS)
        if self.EXTRA_CORS_ORIGINS:
            origins.extend([o.strip() for o in self.EXTRA_CORS_ORIGINS.split(",") if o.strip()])
        return origins

    # Configuración de servidor
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8000"))

    API_V1_STR: str = "/api/v1"

    class Config:
        env_file = ".env"
        case_sensitive = True
        extra = "ignore"


# Instancia global de configuración
settings = Settings()


# Validación de configuración crítica
def validate_settings():
    """
    Valida que las variables críticas estén configuradas
    Se debe llamar al inicio de la aplicación
    """
    errors = []
    warnings = []

    is_prod = settings.ENVIRONMENT == "production"

    # SECRET_KEY no puede ser el default en producción
    if is_prod and settings.SECRET_KEY == "dev-only-secret-change-in-production":
        errors.append("❌ SECRET_KEY debe cambiarse en producción")

    # DATABASE_URL debe estar configurada
    if not settings.DATABASE_URL:
        errors.append("❌ DATABASE_URL no está configurada")

    # Twilio (warnings, no blocking)
    if not settings.TWILIO_ACCOUNT_SID:
        warnings.append("⚠️ TWILIO_ACCOUNT_SID no configurada — SMS deshabilitado")

    if not settings.TWILIO_AUTH_TOKEN:
        warnings.append("⚠️ TWILIO_AUTH_TOKEN no configurado — SMS deshabilitado")

    if not settings.TWILIO_PHONE_NUMBER:
        warnings.append("⚠️ TWILIO_PHONE_NUMBER no configurado — SMS deshabilitado")

    # Google Maps (warning)
    if not settings.GOOGLE_MAPS_API_KEY:
        warnings.append("⚠️ GOOGLE_MAPS_API_KEY no configurada — mapas deshabilitados")

    if is_prod and not settings.SMS_ENABLED:
        warnings.append("ℹ️ SMS_ENABLED=false en producción — OTP SMS deshabilitado (solo Firebase Phone Auth)")

    if is_prod and not settings.TRACCAR_WEBHOOK_SECRET:
        warnings.append("⚠️ TRACCAR_WEBHOOK_SECRET no configurado en producción — webhook Traccar rechazará solicitudes")

    # Mostrar resultados
    def _safe_print(text: str, fallback: str):
        try:
            print(text)
        except UnicodeEncodeError:
            print(fallback)

    if errors:
        _safe_print("\n❌ ERRORES DE CONFIGURACIÓN:", "\n[ERROR] ERRORES DE CONFIGURACION:")
        _safe_print("\n".join(errors), "\n".join(errors))
        print("\nEl servidor NO puede iniciar con estos errores.")
        print("Por favor configura las variables necesarias en el archivo .env\n")
        sys.exit(1)

    if warnings:
        _safe_print("\n⚠️ ADVERTENCIAS:", "\n[WARN] ADVERTENCIAS:")
        print("\n".join(warnings))

    if not errors and not warnings:
        _safe_print("✅ Configuración validada correctamente", "[OK] Configuracion validada correctamente")
    elif not errors:
        _safe_print("✅ Configuración básica OK (con advertencias)", "[OK] Configuracion basica OK (con advertencias)")


# Validar al importar este módulo
if os.getenv("SKIP_CONFIG_VALIDATION") != "true":
    validate_settings()