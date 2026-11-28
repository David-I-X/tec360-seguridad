"""
Configuración de tareas programadas (APScheduler)
Se encarga de monitorear servicios "zombie" y otras tareas periódicas.
"""
import logging
from datetime import datetime, timedelta
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from sqlmodel import Session, select
from sqlalchemy.orm import sessionmaker

from app.core.database import engine
from app.models.service import Service, ServiceStatus

logger = logging.getLogger(__name__)

# Crear un sessionmaker para tareas asíncronas / background
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, class_=Session)

scheduler = AsyncIOScheduler()

async def check_zombie_services():
    """
    Se ejecuta cada 30 minutos.
    Revisa servicios que lleven en estado "in_progress" mucho tiempo:
    - > 6 horas: Alerta al admin
    - > 12 horas: Alerta crítica
    """
    logger.info("Running check_zombie_services task...")
    try:
        with SessionLocal() as session:
            now = datetime.utcnow()
            six_hours_ago = now - timedelta(hours=6)
            twelve_hours_ago = now - timedelta(hours=12)

            # Buscar servicios in_progress
            zombies = session.exec(
                select(Service).where(Service.status == ServiceStatus.in_progress)
            ).all()

            from app.services.notification_service import NotificationService
            from app.schemas.notification import NotificationCreate

            for service in zombies:
                # Asumimos que started_at o updated_at marca cuando inició in_progress
                start_time = service.updated_at
                if not start_time:
                    continue

                if start_time <= twelve_hours_ago:
                    # Critical Alert (12+ hours)
                    await NotificationService.create_notification(
                        session=session,
                        data=NotificationCreate(
                            user_id=service.client_id, # Envíamos a admin/soporte en la vida real
                            title="⚠️ Servicio Zombie Crítico",
                            message=f"El servicio {service.id} lleva más de 12h en progreso.",
                            notification_type="system_alert",
                            service_id=service.id
                        )
                    )
                elif start_time <= six_hours_ago:
                    # Warning Alert (6+ hours)
                    await NotificationService.create_notification(
                        session=session,
                        data=NotificationCreate(
                            user_id=service.technician_id,
                            title="Recordatorio de servicio",
                            message="Llevas más de 6 horas en este servicio. ¿Olvidaste marcarlo como completado?",
                            notification_type="system_alert",
                            service_id=service.id
                        )
                    )
                    
            session.commit()
    except Exception as e:
        logger.error(f"Error in check_zombie_services: {e}")

async def check_pending_services():
    """
    Se ejecuta cada 15 minutos.
    Revisa servicios pendientes:
    - > 2 horas: Alerta al cliente para expandir búsqueda o reprogramar
    """
    logger.info("Running check_pending_services task...")
    try:
        with SessionLocal() as session:
            now = datetime.utcnow()
            two_hours_ago = now - timedelta(hours=2)

            pending = session.exec(
                select(Service).where(Service.status == ServiceStatus.pending)
            ).all()

            from app.services.notification_service import NotificationService
            from app.schemas.notification import NotificationCreate

            for service in pending:
                if service.created_at <= two_hours_ago:
                    # R5: Avoid spamming the client every 15 minutes
                    metadata = dict(service.service_metadata or {})
                    if metadata.get("delay_alert_sent"):
                        continue

                    # Notify client about delay once
                    await NotificationService.create_notification(
                        session=session,
                        data=NotificationCreate(
                            user_id=service.client_id,
                            title="Demora en asignación",
                            message="Tu servicio lleva más de 2 horas sin ser asignado. Puedes reprogramar o contactar a soporte si lo requieres con urgencia.",
                            notification_type="system_alert",
                            service_id=service.id
                        )
                    )
                    metadata["delay_alert_sent"] = True
                    metadata["delay_alert_sent_at"] = now.isoformat()
                    service.service_metadata = metadata
                    session.add(service)
            session.commit()
    except Exception as e:
        logger.error(f"Error in check_pending_services: {e}")

async def clear_expired_suspensions():
    """Clear expired technician suspensions every hour."""
    logger.info("Running clear_expired_suspensions task...")
    try:
        with SessionLocal() as session:
            from app.models.technician import Technician
            now = datetime.utcnow()
            suspended = session.exec(
                select(Technician).where(
                    Technician.suspended_until.is_not(None),
                    Technician.suspended_until <= now
                )
            ).all()
            
            for tech in suspended:
                tech.suspended_until = None
                tech.is_available = True
                tech.cancellation_week_count = 0
                session.add(tech)
                logger.info(f"Cleared suspension for technician {tech.user_id}")
            
            if suspended:
                session.commit()
                logger.info(f"Cleared {len(suspended)} expired suspensions")
    except Exception as e:
        logger.error(f"Error in clear_expired_suspensions: {e}")

async def check_dispatch_waves():
    """
    Se ejecuta cada 20 segundos.
    Verifica ofertas de despacho expiradas y avanza a la siguiente ola.
    """
    try:
        with SessionLocal() as session:
            from app.services.dispatch_service import dispatch_service
            await dispatch_service.check_and_advance_waves(session)
    except Exception as e:
        logger.error(f"Error in check_dispatch_waves: {e}")


async def flush_gps_live_cache():
    """Vuelca en lote cada 5 segundos las posiciones GPS en RAM hacia PostgreSQL."""
    try:
        from app.services.gps_live_cache import gps_live_cache
        if not gps_live_cache.dirty_unique_ids:
            return
        with SessionLocal() as session:
            gps_live_cache.flush_dirty_to_db(session)
    except Exception as e:
        logger.error(f"Error in flush_gps_live_cache: {e}")


async def check_gps_subscriptions_and_sim_risks():
    """Verifica vencimientos, días de gracia (5d), suspensiones y riesgo de cancelación SIM (45d)."""
    try:
        from app.services.gps_subscription_service import gps_subscription_service
        with SessionLocal() as session:
            await gps_subscription_service.process_expirations_and_reminders(session)
    except Exception as e:
        logger.error(f"Error in check_gps_subscriptions_and_sim_risks: {e}")


async def expire_overdue_services_task():
    """Caduca automáticamente servicios abiertos cuya fecha/hora programada o límite de creación expiró."""
    try:
        from app.services.service_expiration_service import service_expiration_service
        with SessionLocal() as session:
            expired_count = await service_expiration_service.expire_overdue_services(session)
            if expired_count:
                logger.info(f"Expired {expired_count} overdue service(s).")
    except Exception as e:
        logger.exception(f"Error in expire_overdue_services_task: {e}")


def start_scheduler():
    """Inicia el scheduler y registra las tareas."""
    scheduler.add_job(flush_gps_live_cache, "interval", seconds=5, id="gps_cache_flush", replace_existing=True)
    scheduler.add_job(check_gps_subscriptions_and_sim_risks, "interval", hours=1, id="gps_subscriptions_check", replace_existing=True)
    scheduler.add_job(check_dispatch_waves, "interval", seconds=20, id="dispatch_waves", replace_existing=True)
    scheduler.add_job(check_zombie_services, "interval", minutes=30, id="zombie_check", replace_existing=True)
    scheduler.add_job(check_pending_services, "interval", minutes=15, id="pending_check", replace_existing=True)
    scheduler.add_job(expire_overdue_services_task, "interval", minutes=5, id="service_expiration_check", replace_existing=True)
    scheduler.add_job(clear_expired_suspensions, "interval", hours=1, id="suspension_cleanup", replace_existing=True)
    scheduler.start()
    logger.info("APScheduler started with jobs: %s", scheduler.get_jobs())

def shutdown_scheduler():
    """Detiene el scheduler."""
    scheduler.shutdown()
    logger.info("APScheduler shut down.")
