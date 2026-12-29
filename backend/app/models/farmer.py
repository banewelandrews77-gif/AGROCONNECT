from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

class Farmer(Base):
    __tablename__ = "farmers"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    farm_name = Column(String(255), nullable=False)
    phone = Column(String(255), nullable=True)  # Fernet Encrypted
    location = Column(String(500), nullable=False)  # Fernet Encrypted
    business_description = Column(Text, nullable=True)
    profile_image = Column(String(255), nullable=True)
    is_live_suspended = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    user = relationship("User", backref="farmer_profile")
    payment_account = relationship("FarmerPaymentAccount", back_populates="farmer", uselist=False)
    products = relationship("Product", back_populates="farmer")

class FarmerPaymentAccount(Base):
    __tablename__ = "farmer_payment_accounts"

    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey("farmers.id"), unique=True, nullable=False)
    provider = Column(String(50), default="paystack", nullable=False)
    subaccount_code = Column(String(100), nullable=False, index=True)
    business_name = Column(String(255), nullable=False)
    settlement_bank = Column(String(255), nullable=False) # Fernet Encrypted
    account_number = Column(String(255), nullable=False) # Fernet Encrypted Bank Account Information
    currency = Column(String(10), default="GHS", nullable=False)
    verification_status = Column(String(50), default="verified", nullable=False)  # pending, verified, rejected
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    farmer = relationship("Farmer", back_populates="payment_account")
