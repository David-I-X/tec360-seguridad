"""
Tec360 Seguridad - Backend API
FastAPI application entry point
"""
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from app.core.rate_limit import limiter
from slowapi import _rate_limit_exceeded_handler
from fastapi.exceptions import RequestValidationError
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware
from app.core.config import settings
from app.api import example, services, technicians, ratings, maps, images, auth, uploads, users, admin
from app.api import ws as websocket_router
from app.api import location as location_router
from app.api import notifications as notifications_router
from app.api import quotations as quotations_router
from app.api import payments as payments_router
from app.api import credits as credits_router
from app.api import reputation as reputation_router
from app.api import chat as chat_router
from app.api import verification as verification_router
from app.api import webhooks as webhooks_router
from app.api import admin_vertical as admin_vertical_router
from app.api import courses as courses_router
from app.api import dispatch as dispatch_router
from app.api import organizations as organizations_router
from app.api import gps as gps_router
from app.api import gps_tech as gps_tech_router
from app.api import gps_admin as gps_admin_router
import os
import logging
import time

# Configurar logging
logging.basicConfig(
    level=logging.INFO if not settings.DEBUG else logging.DEBUG,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# --- Determine docs availability ---
docs_url = "/docs" if settings.ENVIRONMENT != "production" else None
redoc_url = "/redoc" if settings.ENVIRONMENT != "production" else None
openapi_url = "/openapi.json" if settings.ENVIRONMENT != "production" else None


# Inicializar FastAPI
app = FastAPI(
    title=settings.APP_NAME,
    description="API para conectar usuarios con técnicos certificados del SENA",
    version=settings.VERSION,
    docs_url=docs_url,
    redoc_url=redoc_url,
    openapi_url=openapi_url,
)

# Inicializar Rate Limiter
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

@app.on_event("startup")
async def on_startup():
    """Ensure upload directories exist after Docker volumes are mounted."""
    try:
        from app.api.uploads import ensure_upload_dirs
        ensure_upload_dirs()
    except Exception as e:
        logger.warning(f"Failed to create upload dirs on startup: {e}")
    logger.info("Upload directories verified/created")

    # Seed quiz questions if not already present
    if settings.ENVIRONMENT != "test":
        try:
            from app.services.quiz_seed import seed_quiz_questions
            from sqlmodel import Session
            from app.core.database import engine
            with Session(engine) as session:
                seed_quiz_questions(session)
        except Exception as e:
            logger.warning(f"Could not seed quiz questions: {e}")

    # Seed Escuela Tec courses if not already present
    if settings.ENVIRONMENT != "test":
        try:
            from app.services.course_seed import seed_courses
            from sqlmodel import Session, SQLModel
            from app.core.database import engine
            from app import models as _models  # noqa: F401
            SQLModel.metadata.create_all(engine)
            with Session(engine) as session:
                seed_courses(session)
                try:
                    from app.services.gps_seed import seed_gps_catalog
                    seed_gps_catalog(session)
                except Exception as gps_seed_err:
                    logger.warning(f"Could not seed GPS catalog: {gps_seed_err}")
        except Exception as e:
            logger.warning(f"Could not seed Escuela Tec courses: {e}")

    # Ensure DIAN fields exist on payments table
    if settings.ENVIRONMENT != "test":
        try:
            from sqlalchemy import text
            from sqlmodel import Session
            from app.core.database import engine
            with Session(engine) as session:
                for col in [
                    "invoice_number", "cufe", "qr_url", "pdf_url", "dian_status",
                    "tech_invoice_number", "tech_cufe", "tech_qr_url", "tech_pdf_url", "tech_dian_status"
                ]:
                    session.exec(text(f"ALTER TABLE payments ADD COLUMN IF NOT EXISTS {col} VARCHAR;"))
                session.commit()
            logger.info("Payments DIAN columns verified/created")
        except Exception as e:
            logger.warning(f"Could not verify/add DIAN payment columns: {e}")

    # Ensure Quick Mechanics & Recovery values exist in PostgreSQL servicetype enum
    if settings.ENVIRONMENT != "test":
        try:
            from sqlalchemy import text
            from app.core.database import engine
            with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as conn:
                for enum_val in [
                    "vehicle_recovery",
                    "oil_change",
                    "tire_change",
                    "battery_service",
                    "brake_service",
                    "chain_kit_service",
                    "spark_bulbs_wipers",
                ]:
                    conn.execute(text(f"ALTER TYPE servicetype ADD VALUE IF NOT EXISTS '{enum_val}';"))
            logger.info("PostgreSQL servicetype enum values verified/created")
        except Exception as e:
            logger.warning(f"Could not verify/add servicetype enum values: {e}")
    
    # Start background scheduler
    if settings.ENVIRONMENT != "test":
        from app.core.scheduler import start_scheduler
        start_scheduler()

@app.on_event("shutdown")
async def on_shutdown():
    # Stop background scheduler
    if settings.ENVIRONMENT != "test":
        from app.core.scheduler import shutdown_scheduler
        shutdown_scheduler()
    from app.services.telegram_service import close_client
    await close_client()



# --- Security Headers Middleware ---
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if settings.ENVIRONMENT == "production":
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return response

app.add_middleware(SecurityHeadersMiddleware)


# Configurar CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get_cors_origins,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.\d+\.\d+\.\d+)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

static_dir = os.path.join(os.getcwd(), "static")
if not os.path.exists(static_dir):
    os.makedirs(static_dir, exist_ok=True)
app.mount("/static", StaticFiles(directory=static_dir), name="static")

# NOTE: /uploads/ is served by nginx directly from the shared Docker volume.
# Do NOT mount StaticFiles here — it would intercept POST /uploads/avatar with 405.



# Exception Handlers
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = []
    for error in exc.errors():
        field = " -> ".join(str(loc) for loc in error["loc"])
        message = error["msg"]
        errors.append(f"{field}: {message}")
    
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "success": False,
            "error": "Datos inválidos",
            "details": errors,
            "detail": errors[0] if errors else "Datos inválidos"
        }
    )


@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "success": False,
            "error": "Error interno del servidor",
            "detail": str(exc) if settings.DEBUG else "Contacta al administrador"
        }
    )


# --- Routers ---
app.include_router(auth.router)
app.include_router(auth.router, prefix="/api")
if settings.ENVIRONMENT != "production":
    app.include_router(example.router)
app.include_router(services.router)
app.include_router(technicians.router)
app.include_router(ratings.router)
app.include_router(admin.router)
app.include_router(maps.router)
app.include_router(images.router)
app.include_router(uploads.router)
app.include_router(users.router)
app.include_router(websocket_router.router)
app.include_router(websocket_router.router, prefix="/api")

app.include_router(location_router.router)

# Notifications
app.include_router(notifications_router.router)

# Intelligent Dispatch
app.include_router(dispatch_router.router)

# Organizations / Talleres (Cuentas Empresa)
app.include_router(organizations_router.router)
app.include_router(organizations_router.router, prefix="/api")

# Quotations
app.include_router(quotations_router.router)

# Payments (feature-flagged via PAYMENTS_ENABLED)
app.include_router(payments_router.router)

# Credits (Sprint 1)
app.include_router(credits_router.router)

# Reputation (public)
app.include_router(reputation_router.router)

# Chat (messages REST endpoints for service chat)
app.include_router(chat_router.router)

# Verification (technician documents + quiz)
app.include_router(verification_router.router)

# External Webhooks (SaaS Vertical etc.)
app.include_router(webhooks_router.router, prefix="/api/webhooks", tags=["Webhooks"])

# Admin Vertical SaaS Integration (Accounting & DIAN)
app.include_router(admin_vertical_router.router)

# Escuela Tec (E-learning & Certificaciones)
app.include_router(courses_router.router, prefix="/api")
app.include_router(courses_router.router)

# Tec360 GPS (Cliente, Técnicos/Subdistribuidores, Admin)
app.include_router(gps_router.router, prefix="/api")
app.include_router(gps_router.router)
app.include_router(gps_tech_router.router, prefix="/api")
app.include_router(gps_tech_router.router)
app.include_router(gps_admin_router.router, prefix="/api")
app.include_router(gps_admin_router.router)

# Simulation (development only — excluded in production)
if settings.ENVIRONMENT != "production":
    from app.api import simulate as simulate_router
    app.include_router(simulate_router.router)


# --- Health Checks ---
_start_time = time.time()

@app.get("/")
async def root():
    return {
        "message": "Tec360 backend running",
        "status": "healthy",
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
    }


@app.get("/uploads/{folder}/{filename}", tags=["uploads"])
async def serve_local_upload(folder: str, filename: str):
    """Fallback route to serve uploads locally without intercepting POST /uploads/*"""
    import os
    from fastapi.responses import FileResponse
    from fastapi import HTTPException

    if settings.ENVIRONMENT == "production":
        raise HTTPException(status_code=404, detail="File not found")

    # Rechazar segmentos internos (_private) y cualquier carácter de path traversal.
    if (
        not folder
        or not filename
        or folder.startswith("_")
        or filename.startswith("_")
        or folder != os.path.basename(folder)
        or filename != os.path.basename(filename)
        or ".." in folder
        or ".." in filename
    ):
        raise HTTPException(status_code=404, detail="File not found")

    base_dir = os.path.abspath("/opt/tec360-seguridad/uploads")
    folder_dir = os.path.abspath(os.path.join(base_dir, folder))
    file_path = os.path.abspath(os.path.join(folder_dir, filename))

    if (
        os.path.commonpath([base_dir, folder_dir]) != base_dir
        or os.path.commonpath([folder_dir, file_path]) != folder_dir
    ):
        raise HTTPException(status_code=403, detail="Access denied")

    if os.path.isfile(file_path):
        return FileResponse(file_path)
    raise HTTPException(status_code=404, detail="File not found")


@app.get("/health")
async def health():
    """Health check with DB ping"""
    db_status = "unknown"
    try:
        from app.core.database import engine
        from sqlalchemy import text
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            db_status = "connected"
    except Exception as e:
        logger.error(f"Healthcheck database ping failed: {e}")
        db_status = "error"

    from app.services.firebase_service import firebase_service
    uptime_seconds = int(time.time() - _start_time)

    return {
        "status": "healthy" if db_status == "connected" else "degraded",
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
        "uptime_seconds": uptime_seconds,
        "database": db_status,
        "features": {
            "sms_enabled": bool(settings.TWILIO_ACCOUNT_SID),
            "maps_enabled": bool(settings.GOOGLE_MAPS_API_KEY),
            "firebase_configured": firebase_service.is_configured(),
            "docs_enabled": docs_url is not None,
        },
    }


# Event handlers
@app.on_event("startup")
async def startup_event():
    from app.services.firebase_service import firebase_service

    print("\n" + "=" * 50)
    print(" Tec360 Seguridad API iniciada")
    print("=" * 50)
    print(f" Entorno: {settings.ENVIRONMENT}")
    print(f" Database: {'configurada' if settings.DATABASE_URL else ' no configurada'}")
    print(f" Twilio: {'OK' if settings.TWILIO_ACCOUNT_SID else 'Falta'}")
    print(f" Firebase: {'OK' if firebase_service.is_configured() else 'Falta'}")
    print(f" Google Maps: {'OK' if settings.GOOGLE_MAPS_API_KEY else 'Falta'}")
    print(f" CORS origins: {', '.join(settings.ALLOWED_ORIGINS)}")
    if docs_url:
        print(f" Docs: http://{settings.HOST}:{settings.PORT}{docs_url}")
    else:
        print(" Docs: deshabilitados (producción)")
    print("=" * 50 + "\n")

    # Limpiar OTPs expirados al iniciar
    try:
        from app.services.otp_service import otp_service
        deleted = await otp_service.cleanup_expired_otps()
        if deleted > 0:
            logger.info(f"Limpiados {deleted} códigos OTP expirados al iniciar")
    except Exception as e:
        logger.warning(f"No se pudieron limpiar OTPs expirados: {e}")


@app.on_event("shutdown")
async def shutdown_event():
    print("\n Cerrando Tec360 Seguridad API\n")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
    )