"""
SMS Service using Twilio
"""
from twilio.rest import Client
from twilio.base.exceptions import TwilioRestException
from app.core.config import settings
import logging

logger = logging.getLogger(__name__)


class SMSService:
    """Service for sending SMS messages via Twilio"""
    
    def __init__(self):
        """Initialize Twilio client (opcional: sin credenciales el SMS queda deshabilitado)"""
        self.client = None
        self.from_number = settings.TWILIO_PHONE_NUMBER
        if not settings.TWILIO_ACCOUNT_SID or not settings.TWILIO_AUTH_TOKEN:
            logger.warning("Twilio credentials not configured — SMS disabled")
            return
        try:
            self.client = Client(
                settings.TWILIO_ACCOUNT_SID,
                settings.TWILIO_AUTH_TOKEN
            )
            logger.info("Twilio client initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize Twilio client: {e}")
            self.client = None
    
    def _handle_unconfigured(self, channel: str, dev_detail: str) -> bool:
        """Log safe warning in production (no phone/OTP/body) or dev hint in non-prod."""
        if settings.ENVIRONMENT == "production":
            logger.warning(f"Twilio client not configured — {channel} skipped")
        else:
            logger.info(f"[SMS DEV MODE] {dev_detail}")
        return False

    async def send_otp(self, phone: str, code: str) -> bool:
        """
        Send OTP code via SMS
        
        Args:
            phone: Phone number in international format (+57...)
            code: OTP code to send
            
        Returns:
            bool: True if sent successfully, False otherwise
        """
        if self.client is None or not self.from_number:
            return self._handle_unconfigured("SMS OTP", f"To={phone} | OTP={code}")
        try:
            message_body = (
                f"Tu código de verificación para Tec360 es: {code}\n\n"
                f"Este código expira en 5 minutos.\n"
                f"Si no solicitaste este código, ignora este mensaje."
            )
            
            message = self.client.messages.create(
                body=message_body,
                from_=self.from_number,
                to=phone
            )
            
            logger.info(f"SMS sent successfully to {phone}. SID: {message.sid}")
            return True
            
        except TwilioRestException as e:
            logger.error(f"Twilio error sending SMS to {phone}: {e}")
            return False
        except Exception as e:
            logger.error(f"Unexpected error sending SMS to {phone}: {e}")
            return False
    
    async def send_welcome(self, phone: str, name: str) -> bool:
        """
        Send welcome message to new user
        
        Args:
            phone: Phone number in international format
            name: User's name
            
        Returns:
            bool: True if sent successfully
        """
        if self.client is None or not self.from_number:
            return self._handle_unconfigured("Welcome SMS", f"Welcome SMS skipped for {phone}")
        try:
            message_body = (
                f"¡Bienvenido a Tec360, {name}! 🎉\n\n"
                f"Tu cuenta ha sido verificada exitosamente.\n"
                f"Ahora puedes solicitar servicios de técnicos certificados."
            )
            
            message = self.client.messages.create(
                body=message_body,
                from_=self.from_number,
                to=phone
            )
            
            logger.info(f"Welcome SMS sent to {phone}. SID: {message.sid}")
            return True
            
        except Exception as e:
            logger.error(f"Error sending welcome SMS to {phone}: {e}")
            return False


    async def send_custom_sms(self, phone: str, message_body: str) -> bool:
        """Send an arbitrary transactional SMS message via Twilio."""
        if self.client is None or not self.from_number:
            return self._handle_unconfigured("Custom SMS", f"To={phone} | Body={message_body}")
        try:
            message = self.client.messages.create(
                body=message_body,
                from_=self.from_number,
                to=phone,
            )
            logger.info(f"Custom SMS sent successfully to {phone}. SID: {message.sid}")
            return True
        except Exception as e:
            logger.error(f"Error sending custom SMS to {phone}: {e}")
            return False


# Singleton instance
sms_service = SMSService()