from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), unique=True, nullable=False)
    reference = Column(String(100), unique=True, index=True, nullable=False)
    provider = Column(String(50), default="paystack", nullable=False)
    amount_pesewas = Column(Integer, nullable=False)
    currency = Column(String(10), default="GHS", nullable=False)
    status = Column(String(50), default="PENDING", nullable=False)  # PENDING, SUCCESSFUL, FAILED, CANCELLED, ABANDONED
    authorization_url = Column(String(500), nullable=True)
    access_code = Column(String(100), nullable=True)
    paystack_response = Column(Text, nullable=True)
    paid_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    order = relationship("Order", back_populates="payment")
    splits = relationship("PaymentSplit", back_populates="payment", cascade="all, delete-orphan")

    @property
    def amount_ghs(self) -> float:
        return self.amount_pesewas / 100.0

class PaymentSplit(Base):
    __tablename__ = "payment_splits"

    id = Column(Integer, primary_key=True, index=True)
    payment_id = Column(Integer, ForeignKey("payments.id"), nullable=False, index=True)
    farmer_id = Column(Integer, ForeignKey("farmers.id"), nullable=False)
    subaccount_code = Column(String(100), nullable=False)
    farmer_share_pesewas = Column(Integer, nullable=False)
    platform_fee_pesewas = Column(Integer, nullable=False)
    settlement_status = Column(String(50), default="PENDING", nullable=False)  # PENDING, SETTLED, FAILED
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    payment = relationship("Payment", back_populates="splits")
    farmer = relationship("Farmer")

class PaymentWebhookEvent(Base):
    __tablename__ = "payment_webhook_events"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(String(100), unique=True, index=True, nullable=True)
    event_type = Column(String(100), nullable=False)
    reference = Column(String(100), index=True, nullable=False)
    payload = Column(Text, nullable=False)
    signature_verified = Column(Boolean, default=False, nullable=False)
    status = Column(String(50), default="PROCESSED", nullable=False)  # PROCESSED, IGNORED, FAILED
    processed_at = Column(DateTime(timezone=True), server_default=func.now())
