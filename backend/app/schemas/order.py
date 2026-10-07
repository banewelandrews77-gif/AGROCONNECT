from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class OrderItemOut(BaseModel):
    id: int
    product_id: int
    farmer_id: int
    quantity: float
    unit_price_pesewas: int
    subtotal_pesewas: int
    unit_price_ghs: float
    subtotal_ghs: float
    product_name: Optional[str] = None

    class Config:
        from_attributes = True

class OrderCreate(BaseModel):
    delivery_address: str
    delivery_city: str
    contact_phone: str
    notes: Optional[str] = None

class OrderStatusUpdate(BaseModel):
    order_status: str  # PENDING, CONFIRMED, PROCESSING, READY_FOR_DELIVERY, OUT_FOR_DELIVERY, DELIVERED, CANCELLED, FAILED

class OrderOut(BaseModel):
    id: int
    order_number: str
    buyer_id: int
    total_amount_pesewas: int
    total_amount_ghs: float
    payment_status: str
    order_status: str
    delivery_address: str
    delivery_city: str
    contact_phone: str
    notes: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    items: List[OrderItemOut] = []

    class Config:
        from_attributes = True
