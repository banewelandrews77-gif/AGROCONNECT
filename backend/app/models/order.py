from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(50), unique=True, index=True, nullable=False)
    buyer_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    total_amount_pesewas = Column(Integer, nullable=False)  # integer minor units
    payment_status = Column(String(50), default="PENDING", nullable=False)  # PENDING, SUCCESSFUL, FAILED, CANCELLED, ABANDONED
    order_status = Column(String(50), default="PENDING", nullable=False)  # PENDING, CONFIRMED, PROCESSING, READY_FOR_DELIVERY, OUT_FOR_DELIVERY, DELIVERED, CANCELLED, FAILED
    delivery_address = Column(String(500), nullable=False) # Fernet Encrypted Address
    delivery_city = Column(String(100), nullable=False)
    contact_phone = Column(String(255), nullable=False) # Fernet Encrypted User Phone Number
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    buyer = relationship("User", backref="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    payment = relationship("Payment", back_populates="order", uselist=False)
    delivery = relationship("Delivery", back_populates="order", uselist=False)

    @property
    def total_amount_ghs(self) -> float:
        return self.total_amount_pesewas / 100.0

class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    farmer_id = Column(Integer, ForeignKey("farmers.id"), nullable=False, index=True)
    quantity = Column(Float, nullable=False)
    unit_price_pesewas = Column(Integer, nullable=False)
    subtotal_pesewas = Column(Integer, nullable=False)

    order = relationship("Order", back_populates="items")
    product = relationship("Product")
    farmer = relationship("Farmer")

    @property
    def unit_price_ghs(self) -> float:
        return self.unit_price_pesewas / 100.0

    @property
    def subtotal_ghs(self) -> float:
        return self.subtotal_pesewas / 100.0
