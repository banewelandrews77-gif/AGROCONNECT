from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey("farmers.id"), nullable=False, index=True)
    name = Column(String(255), nullable=False, index=True)
    category = Column(String(100), nullable=False, index=True)  # Vegetables, Fruits, Grains & Cereals, Tubers, Poultry & Livestock, Spices
    description = Column(Text, nullable=False)
    price_pesewas = Column(Integer, nullable=False)  # Integer minor currency units (e.g. 5000 = GHS 50.00)
    unit = Column(String(50), nullable=False)  # kg, bag, crate, bunch, basket, piece
    quantity = Column(Float, nullable=False, default=0.0)
    location = Column(String(255), nullable=False)
    images = Column(Text, nullable=True)  # Comma-separated URLs or JSON
    availability_status = Column(String(50), default="available", nullable=False)  # available, out_of_stock, inactive
    approval_status = Column(String(50), default="PENDING", nullable=False)  # PENDING, APPROVED, REJECTED
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    farmer = relationship("Farmer", back_populates="products")
    reviews = relationship("Review", back_populates="product", cascade="all, delete-orphan")

    @property
    def price_ghs(self) -> float:
        return self.price_pesewas / 100.0
