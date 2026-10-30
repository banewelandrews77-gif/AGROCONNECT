from pydantic import BaseModel, Field, field_validator
from typing import List, Optional
from datetime import datetime
from app.services.crypto import decrypt_value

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

    @field_validator('delivery_address', 'contact_phone', mode='before')
    @classmethod
    def decrypt_order_fields(cls, v):
        if isinstance(v, str) and v.startswith('enc:'):
            return decrypt_value(v)
        return v

    class Config:
        from_attributes = True
