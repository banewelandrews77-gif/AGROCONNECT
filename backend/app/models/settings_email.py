from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class PlatformSetting(Base):
    __tablename__ = "platform_settings"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(100), unique=True, nullable=False, index=True)
    value_encrypted = Column(Text, nullable=True)
    is_secret = Column(Boolean, default=False, nullable=False)
    updated_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    updated_by = relationship("User")


class EmailMessage(Base):
    __tablename__ = "email_messages"

    id = Column(Integer, primary_key=True, index=True)
    sender_user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    recipient_user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    sender_email = Column(String(255), nullable=False, index=True)
    recipient_email = Column(String(255), nullable=False, index=True)
    subject = Column(String(255), nullable=False)
    body_text = Column(Text, nullable=False)
    body_html = Column(Text, nullable=True)
    direction = Column(String(20), default="OUTBOUND", nullable=False, index=True)  # OUTBOUND, INBOUND
    category = Column(String(50), default="USER_MESSAGE", nullable=False)  # USER_MESSAGE, SYSTEM, OTP, ORDER, ADMIN
    status = Column(String(30), default="SENT", nullable=False)  # SENT, RECEIVED, QUEUED, FAILED
    external_message_id = Column(String(255), nullable=True, index=True)
    is_read = Column(Boolean, default=False, nullable=False)
    error_detail = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    sender_user = relationship("User", foreign_keys=[sender_user_id])
    recipient_user = relationship("User", foreign_keys=[recipient_user_id])
