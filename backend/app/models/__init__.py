"""
Export all models for easy access and ensuring SQLModel metadata registration.
"""
from app.models.user import User
from app.models.technician import Technician, TechnicianRank
from app.models.service import Service, ServiceStatus, ServiceType, VehicleType
from app.models.quotation import Quotation, QuotationStatus
from app.models.payment import Payment, PaymentStatus, PaymentMethod
from app.models.credit import (
    TechnicianCredit,
    CreditTransaction,
    CreditTransactionType,
    CreditTopUpRequest,
    CreditTopUpStatus,
)
from app.models.verification import (
    TechnicianDocument,
    QuizQuestion,
    QuizAttempt,
    VerificationStatus,
    DocumentStatus,
)
from app.models.notification import Notification
from app.models.message import Message
from app.models.incident import IncidentReport, IncidentType
from app.models.portfolio import PortfolioImage
from app.models.dispatch import DispatchOffer, DispatchOfferStatus
from app.models.organization import (
    Organization,
    OrganizationMember,
    OrgRole,
    OrgMemberStatus,
    DispatchMode,
)
from app.models.push_token import PushToken
from app.models.schedule import TechnicianSchedule
from app.models.extras import ServiceRating, ServiceImage, RatedBy, ImageType
from app.models.course import (
    Course,
    Lesson,
    CourseQuiz,
    Enrollment,
    LessonProgress,
    CourseCategory,
    CourseDifficulty,
    EnrollmentStatus,
)
from app.models.gps import (
    IdFormatRule,
    GpsDeviceStatus,
    SimCardStatus,
    SimRechargeStatus,
    SimRechargeProviderType,
    GpsSubscriptionStatus,
    GpsDeviceModel,
    SimPlan,
    SimCard,
    SimRecharge,
    GpsDevice,
    GpsPlan,
    GpsSubscription,
    GpsClaimInvite,
    GpsCommandLog,
    compute_traccar_unique_id,
)

__all__ = [
    "User",
    "Technician",
    "TechnicianRank",
    "Service",
    "ServiceStatus",
    "ServiceType",
    "VehicleType",
    "Quotation",
    "QuotationStatus",
    "Payment",
    "PaymentStatus",
    "PaymentMethod",
    "TechnicianCredit",
    "CreditTransaction",
    "CreditTransactionType",
    "CreditTopUpRequest",
    "CreditTopUpStatus",
    "TechnicianDocument",
    "QuizQuestion",
    "QuizAttempt",
    "VerificationStatus",
    "DocumentStatus",
    "Notification",
    "Message",
    "IncidentReport",
    "IncidentType",
    "PortfolioImage",
    "PushToken",
    "TechnicianSchedule",
    "ServiceRating",
    "ServiceImage",
    "RatedBy",
    "ImageType",
    "Course",
    "Lesson",
    "CourseQuiz",
    "Enrollment",
    "LessonProgress",
    "CourseCategory",
    "CourseDifficulty",
    "EnrollmentStatus",
    "DispatchOffer",
    "DispatchOfferStatus",
    "Organization",
    "OrganizationMember",
    "OrgRole",
    "OrgMemberStatus",
    "DispatchMode",
    "IdFormatRule",
    "GpsDeviceStatus",
    "SimCardStatus",
    "SimRechargeStatus",
    "SimRechargeProviderType",
    "GpsSubscriptionStatus",
    "GpsDeviceModel",
    "SimPlan",
    "SimCard",
    "SimRecharge",
    "GpsDevice",
    "GpsPlan",
    "GpsSubscription",
    "GpsClaimInvite",
    "GpsCommandLog",
    "compute_traccar_unique_id",
]
