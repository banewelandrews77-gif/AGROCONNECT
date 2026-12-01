from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

class ProductBase(BaseModel):
    name: str
    category: str
    description: str
    price_pesewas: int = Field(..., gt=0, description="Price in minor units / pesewas (e.g. 5000 = 50.00 GHS)")
    unit: str  # kg, bag, crate, bunch, basket, piece
    quantity: float = Field(..., ge=0)
    location: str
    images: Optional[str] = None
    availability_status: str = "available"
    approval_status: str = "PENDING"

class ProductCreate(ProductBase):
    pass

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    price_pesewas: Optional[int] = Field(None, gt=0)
    unit: Optional[str] = None
    quantity: Optional[float] = Field(None, ge=0)
    location: Optional[str] = None
    images: Optional[str] = None
    availability_status: Optional[str] = None
    approval_status: Optional[str] = None

class ProductApprovalUpdate(BaseModel):
    approval_status: str = Field(..., description="APPROVED, REJECTED, or PENDING")
    notes: Optional[str] = None

class ProductOut(ProductBase):
    id: int
    farmer_id: int
    price_ghs: float
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    farmer_name: Optional[str] = None
    farmer_phone: Optional[str] = None
    average_rating: Optional[float] = 0.0
    review_count: Optional[int] = 0

    class Config:
        from_attributes = True
