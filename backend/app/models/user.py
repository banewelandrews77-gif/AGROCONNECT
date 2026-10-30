from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.sql import func
from app.database import Base
from app.services.crypto import decrypt_value

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    phone_number = Column(String(255), nullable=True)  # Fernet Encrypted
    role = Column(String(50), default="buyer", nullable=False)  # farmer, buyer, delivery_agent, admin
    location = Column(String(500), nullable=True)  # Fernet Encrypted Address
    national_id = Column(String(255), nullable=True)  # Fernet Encrypted Ghana Card / National ID
    is_verified = Column(Boolean, default=False, nullable=False)  # OTP Verified Status
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    @property
    def plain_phone_number(self) -> str | None:
        return decrypt_value(self.phone_number)

    @property
    def plain_location(self) -> str | None:
        return decrypt_value(self.location)

    @property
    def plain_national_id(self) -> str | None:
        return decrypt_value(self.national_id)

