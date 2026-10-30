from datetime import datetime, timedelta, timezone
import random
from sqlalchemy import Column, Integer, String, Boolean, DateTime
from app.database import Base

class OTPVerification(Base):
    __tablename__ = "otp_verifications"

    id = Column(Integer, primary_key=True, index=True)
    identifier = Column(String(255), index=True, nullable=False) # email or phone
    otp_code = Column(String(10), nullable=False)
    purpose = Column(String(50), default="registration", nullable=False) # registration, login, verification
    is_verified = Column(Boolean, default=False, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    @classmethod
    def generate_otp(cls, length: int = 6) -> str:
        # Cryptographically pseudo-random 6-digit OTP code
        return f"{random.randint(100000, 999999)}"

    @classmethod
    def create_otp_record(cls, identifier: str, purpose: str = "registration", validity_minutes: int = 10):
        code = cls.generate_otp()
        expiry = datetime.now(timezone.utc) + timedelta(minutes=validity_minutes)
        return cls(
            identifier=identifier.strip().lower(),
            otp_code=code,
            purpose=purpose,
            is_verified=False,
            expires_at=expiry
        )

    def is_valid(self, code: str) -> bool:
        now = datetime.now(timezone.utc)
        # Ensure timezone comparison compatibility
        expiry = self.expires_at
        if expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)
        return not self.is_verified and self.otp_code == code.strip() and now <= expiry
