from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

class Delivery(Base):
    __tablename__ = "deliveries"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), unique=True, nullable=False)
    delivery_agent_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    status = Column(String(50), default="ASSIGNED", nullable=False)  # ASSIGNED, ACCEPTED, PICKED_UP, IN_TRANSIT, DELIVERED
    pickup_location = Column(String(255), nullable=False)
    delivery_location = Column(String(255), nullable=False)
    current_lat = Column(Float, nullable=True)
    current_lng = Column(Float, nullable=True)
    notes = Column(Text, nullable=True)
    assigned_at = Column(DateTime(timezone=True), server_default=func.now())
    delivered_at = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    order = relationship("Order", back_populates="delivery")
    delivery_agent = relationship("User")
    location_events = relationship("LocationEvent", back_populates="delivery", cascade="all, delete-orphan")
    responses = relationship("DeliveryResponse", back_populates="delivery", cascade="all, delete-orphan")


class DeliveryResponse(Base):
    __tablename__ = "delivery_responses"

    id = Column(Integer, primary_key=True, index=True)
    delivery_id = Column(Integer, ForeignKey("deliveries.id"), nullable=False, index=True)
    transporter_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    decision = Column(String(20), nullable=False)  # ACCEPTED, DECLINED
    reason = Column(Text, nullable=True)
    responded_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    delivery = relationship("Delivery", back_populates="responses")
    transporter = relationship("User")

class LocationEvent(Base):
    __tablename__ = "location_events"

    id = Column(Integer, primary_key=True, index=True)
    delivery_id = Column(Integer, ForeignKey("deliveries.id"), nullable=False, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    location_name = Column(String(255), nullable=True)
    status = Column(String(50), nullable=False)
    timestamp = Column(DateTime(timezone=True), server_default=func.now())

    delivery = relationship("Delivery", back_populates="location_events")
