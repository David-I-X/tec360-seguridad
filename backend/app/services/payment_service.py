"""
Servicio de Pagos — Tec360 Seguridad
Lógica de negocio para pagos en efectivo y digitales
"""
import asyncio
import logging
from datetime import datetime
from typing import Optional
from uuid import UUID, uuid4

from fastapi import HTTPException
from sqlmodel import Session, func, select

from app.models.payment import Payment, PaymentMethod, PaymentStatus
from app.models.service import Service
from app.models.user import User
from app.schemas.payment import (
    CashPaymentConfirm,
    DigitalPaymentIntent,
    PaymentListResponse,
    PaymentIntentResponse,
    PaymentResponse,
)

logger = logging.getLogger(__name__)


class PaymentService:
    """Service layer para pagos"""

    # ── Helper: Trigger DIAN invoices ────────────────────────
    def _trigger_dian_invoices(self, service: Service, payment: Payment):
        """
        Dispara la generación de facturas DIAN de forma asíncrona.
        - Factura A: Al Cliente Final (mandate_service)
        - Factura B: Al Técnico por Comisión (platform_commission)
        Guarda invoice_number, cufe, qr_url, pdf_url, dian_status en el Payment.
        """
        from app.services.sas_service import create_dian_invoice, sync_contact_to_sas
        from app.core.database import engine
        from sqlmodel import Session as SqlSession

        async def _trigger(client_uid, tech_uid, svc_id, svc_type, svc_title, pmt_id, pmt_amount):
            try:
                with SqlSession(engine) as session_bg:
                    payment_db = session_bg.get(Payment, pmt_id)
                    if not payment_db:
                        logger.error(f"Payment {pmt_id} not found for DIAN invoice trigger")
                        return

                    # 1. Factura A: Cliente Final
                    client_user = session_bg.get(User, client_uid)
                    if client_user:
                        if not client_user.sas_contact_id:
                            c_sas_id = await sync_contact_to_sas(client_user)
                            if c_sas_id:
                                client_user.sas_contact_id = str(c_sas_id)
                                session_bg.add(client_user)
                                session_bg.commit()
                        if client_user.sas_contact_id:
                            sku = svc_type or "servicio_seguridad"
                            desc = svc_title or f"Servicio: {sku}"
                            items_client = [{
                                "sku": sku,
                                "description": desc,
                                "quantity": 1,
                                "unit_price": pmt_amount,
                                "tax_rate": 0.19,
                            }]
                            invoice_data = await create_dian_invoice(
                                sas_contact_id=client_user.sas_contact_id,
                                items=items_client,
                                auto_accounting=False,
                                invoice_type="mandate_service",
                            )
                            # Store DIAN data in payment record
                            if invoice_data:
                                payment_db.invoice_number = invoice_data.get("invoice_number")
                                payment_db.cufe = invoice_data.get("cufe")
                                payment_db.qr_url = invoice_data.get("qr_url")
                                payment_db.pdf_url = invoice_data.get("pdf_url")
                                payment_db.dian_status = invoice_data.get("dian_status", "accepted")
                                session_bg.add(payment_db)
                                session_bg.commit()
                                logger.info(
                                    f"DIAN data stored for payment {pmt_id}: "
                                    f"invoice={invoice_data.get('invoice_number')}"
                                )

                    # 2. Factura B: Comisión de Intermediación al Técnico
                    if tech_uid:
                        tech_user = session_bg.get(User, tech_uid)
                        if tech_user:
                            if not tech_user.sas_contact_id:
                                t_sas_id = await sync_contact_to_sas(tech_user)
                                if t_sas_id:
                                    tech_user.sas_contact_id = str(t_sas_id)
                                    session_bg.add(tech_user)
                                    session_bg.commit()
                            if tech_user.sas_contact_id:
                                commission_amount = round(pmt_amount * 0.10, 2)
                                items_commission = [{
                                    "sku": "platform_fee",
                                    "description": (
                                        f"Comisión de intermediación por servicio "
                                        f"{svc_title or svc_type} #{str(svc_id)[:8]}"
                                    ),
                                    "quantity": 1,
                                    "unit_price": commission_amount,
                                    "tax_rate": 0.19,
                                }]
                                tech_invoice = await create_dian_invoice(
                                    sas_contact_id=tech_user.sas_contact_id,
                                    items=items_commission,
                                    auto_accounting=True,
                                    invoice_type="platform_commission",
                                )
                                if tech_invoice:
                                    payment_db.tech_invoice_number = tech_invoice.get("invoice_number")
                                    payment_db.tech_cufe = tech_invoice.get("cufe")
                                    payment_db.tech_qr_url = tech_invoice.get("qr_url")
                                    payment_db.tech_pdf_url = tech_invoice.get("pdf_url")
                                    payment_db.tech_dian_status = tech_invoice.get("dian_status", "accepted")
                                    session_bg.add(payment_db)
                                    session_bg.commit()
                                    logger.info(
                                        f"DIAN tech commission invoice stored for payment {pmt_id}: "
                                        f"invoice={tech_invoice.get('invoice_number')}"
                                    )
            except Exception as e:
                logger.error(f"Error in background DIAN invoice trigger: {e}")

        asyncio.create_task(_trigger(
            service.client_id,
            service.technician_id,
            service.id,
            service.service_type,
            service.title,
            payment.id,
            payment.amount,
        ))

    # ── Cash Payment ──────────────────────────────────────

    async def confirm_cash_payment(
        self,
        session: Session,
        data: CashPaymentConfirm,
        technician_id: str,
    ) -> PaymentResponse:
        """Técnico confirma que recibió pago en efectivo del cliente"""
        service = session.get(Service, UUID(data.service_id))
        if not service:
            raise HTTPException(status_code=404, detail="Servicio no encontrado")

        # Verify the technician is assigned to this service
        if str(service.technician_id) != str(technician_id):
            raise HTTPException(
                status_code=403,
                detail="Solo el técnico asignado puede confirmar el pago"
            )

        # Check if payment already exists for this service
        existing = session.exec(
            select(Payment).where(
                Payment.service_id == service.id,
                Payment.status.in_(["approved", "confirmed_by_technician", "confirmed_by_admin"])
            )
        ).first()
        if existing:
            raise HTTPException(
                status_code=400,
                detail="Ya existe un pago registrado para este servicio"
            )

        payment = Payment(
            service_id=service.id,
            client_id=service.client_id,
            technician_id=UUID(technician_id),
            amount=data.amount,
            currency="COP",
            payment_method=PaymentMethod.cash,
            payment_provider="manual",
            status=PaymentStatus.confirmed_by_technician,
            notes=data.notes,
            paid_at=datetime.utcnow(),
            confirmed_by=UUID(technician_id),
        )

        service.payment_status = "paid"
        session.add(service)
        session.add(payment)
        session.commit()
        session.refresh(payment)

        # Trigger DIAN invoices in background
        self._trigger_dian_invoices(service, payment)

        return self._to_response(payment, session)

    # ── Digital Payment (Sandbox) ─────────────────────────

    async def create_digital_intent(
        self,
        session: Session,
        data: DigitalPaymentIntent,
        client_id: str,
    ) -> PaymentIntentResponse:
        """
        Crea un intent de pago digital (sandbox).
        Genera un transaction_id tipo Wompi y crea el Payment en status=pending.
        """
        service = session.get(Service, UUID(data.service_id))
        if not service:
            raise HTTPException(status_code=404, detail="Servicio no encontrado")

        # Verify client owns the service
        if str(service.client_id) != str(client_id):
            raise HTTPException(
                status_code=403,
                detail="Solo el cliente del servicio puede realizar el pago"
            )

        # Check for existing approved payment
        existing = session.exec(
            select(Payment).where(
                Payment.service_id == service.id,
                Payment.status.in_(["approved", "confirmed_by_technician", "confirmed_by_admin"])
            )
        ).first()
        if existing:
            raise HTTPException(
                status_code=400,
                detail="Ya existe un pago aprobado para este servicio"
            )

        # Map string to PaymentMethod enum
        method_map = {
            "pse": PaymentMethod.pse,
            "nequi": PaymentMethod.nequi,
            "daviplata": PaymentMethod.daviplata,
            "card": PaymentMethod.card,
        }
        pm = method_map.get(data.payment_method)
        if not pm:
            raise HTTPException(
                status_code=400,
                detail=f"Método de pago no válido: {data.payment_method}"
            )

        # Generate sandbox transaction ID
        transaction_id = f"sandbox-{uuid4().hex[:16]}"

        payment = Payment(
            service_id=service.id,
            client_id=UUID(client_id),
            technician_id=service.technician_id,
            amount=data.amount,
            currency="COP",
            payment_method=pm,
            payment_provider="wompi_sandbox",
            provider_reference=transaction_id,
            status=PaymentStatus.pending,
            notes=f"Pago digital {data.payment_method}"
                  + (f" - Banco: {data.bank_name}" if data.bank_name else "")
                  + (f" - Tarjeta: ****{data.card_last_four}" if data.card_last_four else ""),
        )
        session.add(payment)
        session.commit()
        session.refresh(payment)

        return PaymentIntentResponse(
            transaction_id=transaction_id,
            status="processing",
            payment_method=data.payment_method,
            amount=data.amount,
            message="Procesando pago...",
        )

    async def confirm_digital_payment(
        self,
        session: Session,
        transaction_id: str,
        client_id: str,
    ) -> PaymentResponse:
        """
        Confirma un pago digital sandbox.
        En producción real esto vendría del webhook de Wompi.
        """
        payment = session.exec(
            select(Payment).where(
                Payment.provider_reference == transaction_id,
                Payment.status == PaymentStatus.pending,
            )
        ).first()

        if not payment:
            raise HTTPException(
                status_code=404,
                detail="Transacción no encontrada o ya procesada"
            )

        # Verify client
        if str(payment.client_id) != str(client_id):
            raise HTTPException(
                status_code=403,
                detail="No autorizado para confirmar esta transacción"
            )

        # Approve the payment
        payment.status = PaymentStatus.approved
        payment.paid_at = datetime.utcnow()
        payment.confirmed_by = UUID(client_id)
        payment.updated_at = datetime.utcnow()

        # Update service payment status
        service = session.get(Service, payment.service_id)
        if service:
            service.payment_status = "paid"
            service.payment_method = "online"
            session.add(service)

        session.add(payment)
        session.commit()
        session.refresh(payment)

        # Trigger DIAN invoices in background
        if service:
            self._trigger_dian_invoices(service, payment)

        return self._to_response(payment, session)

    # ── Admin ─────────────────────────────────────────────

    async def admin_confirm_payment(
        self,
        session: Session,
        payment_id: str,
        admin_id: str,
    ) -> PaymentResponse:
        """Admin valida un pago en efectivo confirmado por el técnico"""
        payment = session.get(Payment, UUID(payment_id))
        if not payment:
            raise HTTPException(status_code=404, detail="Pago no encontrado")

        if payment.status != PaymentStatus.confirmed_by_technician:
            raise HTTPException(
                status_code=400,
                detail="Solo se pueden validar pagos confirmados por el técnico"
            )

        payment.status = PaymentStatus.confirmed_by_admin
        payment.confirmed_by = UUID(admin_id)
        payment.updated_at = datetime.utcnow()

        session.add(payment)
        session.commit()
        session.refresh(payment)

        return self._to_response(payment, session)

    async def ensure_tech_commission_invoice(self, session: Session, payment: Payment) -> Payment:
        """Genera o asegura la factura DIAN de comisión para el técnico si no está presente."""
        if not payment or payment.tech_pdf_url or not payment.technician_id:
            return payment
        if payment.status not in [PaymentStatus.approved, PaymentStatus.confirmed_by_technician, PaymentStatus.confirmed_by_admin]:
            return payment

        try:
            from app.services.sas_service import create_dian_invoice, sync_contact_to_sas
            tech_user = session.get(User, payment.technician_id)
            if tech_user:
                if not tech_user.sas_contact_id:
                    t_sas_id = await sync_contact_to_sas(tech_user)
                    if t_sas_id:
                        tech_user.sas_contact_id = str(t_sas_id)
                        session.add(tech_user)
                        session.commit()
                if tech_user.sas_contact_id:
                    commission_amount = round(payment.amount * 0.10, 2)
                    service = session.get(Service, payment.service_id)
                    svc_title = service.title if service else "Servicio"
                    svc_type = service.service_type if service else "servicio"
                    items_commission = [{
                        "sku": "platform_fee",
                        "description": (
                            f"Comisión de intermediación por servicio "
                            f"{svc_title or svc_type} #{str(payment.service_id)[:8]}"
                        ),
                        "quantity": 1,
                        "unit_price": commission_amount,
                        "tax_rate": 0.19,
                    }]
                    tech_invoice = await create_dian_invoice(
                        sas_contact_id=tech_user.sas_contact_id,
                        items=items_commission,
                        auto_accounting=True,
                        invoice_type="platform_commission",
                    )
                    if tech_invoice:
                        payment.tech_invoice_number = tech_invoice.get("invoice_number")
                        payment.tech_cufe = tech_invoice.get("cufe")
                        payment.tech_qr_url = tech_invoice.get("qr_url")
                        payment.tech_pdf_url = tech_invoice.get("pdf_url")
                        payment.tech_dian_status = tech_invoice.get("dian_status", "accepted")
                        session.add(payment)
                        session.commit()
                        session.refresh(payment)
        except Exception as e:
            logger.warning(f"Error asegurando factura DIAN de comisión: {e}")
        return payment

    # ── Queries ───────────────────────────────────────────

    async def get_service_payment(
        self,
        session: Session,
        service_id: str,
        user_id: Optional[str] = None,
        user_role: Optional[str] = None,
    ) -> Optional[PaymentResponse]:
        """Get payment info for a specific service"""
        payment = session.exec(
            select(Payment).where(Payment.service_id == UUID(service_id))
        ).first()

        if not payment:
            return None

        if user_role != "admin" and str(user_id) not in (
            str(payment.client_id),
            str(payment.technician_id),
        ):
            raise HTTPException(
                status_code=403,
                detail="No autorizado para consultar este pago",
            )

        return self._to_response(payment, session)

    async def list_payments(
        self,
        session: Session,
        skip: int = 0,
        limit: int = 50,
        status_filter: Optional[str] = None,
        method_filter: Optional[str] = None,
    ) -> PaymentListResponse:
        """Admin: list all payments with filters"""
        query = select(Payment)

        if status_filter:
            query = query.where(Payment.status == status_filter)
        if method_filter:
            query = query.where(Payment.payment_method == method_filter)

        total = session.exec(select(func.count()).select_from(query.subquery())).one()
        payments = session.exec(
            query.order_by(Payment.created_at.desc()).offset(skip).limit(limit)
        ).all()

        items = [self._to_response(p, session) for p in payments]

        return PaymentListResponse(items=items, total=total)

    def _to_response(self, payment: Payment, session: Session) -> PaymentResponse:
        """Convert payment model to response schema with hydrated names"""
        client = session.get(User, payment.client_id) if payment.client_id else None
        technician = session.get(User, payment.technician_id) if payment.technician_id else None
        service = session.get(Service, payment.service_id) if payment.service_id else None

        return PaymentResponse(
            id=str(payment.id),
            service_id=str(payment.service_id),
            client_id=str(payment.client_id),
            technician_id=str(payment.technician_id) if payment.technician_id else None,
            quotation_id=str(payment.quotation_id) if payment.quotation_id else None,
            amount=payment.amount,
            currency=payment.currency,
            payment_method=payment.payment_method,
            payment_provider=payment.payment_provider,
            provider_reference=payment.provider_reference,
            status=payment.status,
            notes=payment.notes,
            paid_at=payment.paid_at,
            confirmed_by=str(payment.confirmed_by) if payment.confirmed_by else None,
            created_at=payment.created_at,
            client_name=client.full_name if client else None,
            technician_name=technician.full_name if technician else None,
            service_title=service.title if service else None,
            # DIAN fields (Factura A - Cliente)
            invoice_number=payment.invoice_number,
            cufe=payment.cufe,
            qr_url=payment.qr_url,
            pdf_url=payment.pdf_url,
            dian_status=payment.dian_status,
            # DIAN fields (Factura B - Técnico)
            tech_invoice_number=payment.tech_invoice_number,
            tech_cufe=payment.tech_cufe,
            tech_qr_url=payment.tech_qr_url,
            tech_pdf_url=payment.tech_pdf_url,
            tech_dian_status=payment.tech_dian_status,
            commission_amount=round(payment.amount * 0.10, 2),
        )

    # ── Technician Stats ──────────────────────────────────

    async def get_technician_summary(
        self,
        session: Session,
        technician_id: str,
    ):
        """Get payment summary stats for a technician"""
        from app.schemas.payment import TechnicianPaymentSummary

        tech_uuid = UUID(technician_id)

        # Total collected (confirmed_by_technician + confirmed_by_admin)
        total_collected = session.exec(
            select(func.coalesce(func.sum(Payment.amount), 0)).where(
                Payment.technician_id == tech_uuid,
                Payment.status.in_(["confirmed_by_technician", "confirmed_by_admin"]),
            )
        ).one()

        payments_count = session.exec(
            select(func.count()).where(
                Payment.technician_id == tech_uuid,
                Payment.status.in_(["confirmed_by_technician", "confirmed_by_admin"]),
            )
        ).one()

        pending_validation = session.exec(
            select(func.count()).where(
                Payment.technician_id == tech_uuid,
                Payment.status == "confirmed_by_technician",
            )
        ).one()

        validated = session.exec(
            select(func.count()).where(
                Payment.technician_id == tech_uuid,
                Payment.status == "confirmed_by_admin",
            )
        ).one()

        return TechnicianPaymentSummary(
            total_collected=float(total_collected),
            payments_count=payments_count,
            pending_validation=pending_validation,
            validated=validated,
        )

    async def get_technician_payments(
        self,
        session: Session,
        technician_id: str,
        skip: int = 0,
        limit: int = 50,
    ) -> PaymentListResponse:
        """List payments registered by a specific technician"""
        tech_uuid = UUID(technician_id)
        query = select(Payment).where(Payment.technician_id == tech_uuid)

        total = session.exec(select(func.count()).select_from(query.subquery())).one()
        payments = session.exec(
            query.order_by(Payment.created_at.desc()).offset(skip).limit(limit)
        ).all()

        items = [self._to_response(p, session) for p in payments]
        return PaymentListResponse(items=items, total=total)


payment_service = PaymentService()
