from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from app.schemas.product import ProductOut

class CartItemCreate(BaseModel):
    product_id: int
    quantity: float = Field(..., gt=0)

class CartItemUpdate(BaseModel):
    quantity: float = Field(..., gt=0)

class CartItemOut(BaseModel):
    id: int
    user_id: int
    product_id: int
    quantity: float
    created_at: Optional[datetime] = None
    product: Optional[ProductOut] = None

    class Config:
        from_attributes = True
