from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    action = Column(String(100), nullable=False, index=True)  # USER_LOGIN, USER_LOGOUT, PRODUCT_CREATED, PRODUCT_UPDATED, ORDER_CREATED, PAYMENT_UPDATED, DELIVERY_UPDATED, USER_ROLE_CHANGED, ADMIN_ACTION
    resource = Column(String(100), nullable=True)
    ip_address = Column(String(50), nullable=True)
    details = Column(Text, nullable=True)
    status = Column(String(50), default="SUCCESS", nullable=False)
    timestamp = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    user = relationship("User")
