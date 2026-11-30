from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from app.schemas.order import OrderOut

class LocationEventCreate(BaseModel):
    latitude: float
    longitude: float
    location_name: Optional[str] = None
    status: str

class LocationEventOut(BaseModel):
    id: int
    delivery_id: int
    latitude: float
    longitude: float
    location_name: Optional[str] = None
    status: str
    timestamp: datetime

    class Config:
        from_attributes = True

class DeliveryStatusUpdate(BaseModel):
    status: str  # ASSIGNED, ACCEPTED, PICKED_UP, IN_TRANSIT, DELIVERED
    current_lat: Optional[float] = None
    current_lng: Optional[float] = None
    location_name: Optional[str] = None
    notes: Optional[str] = None

class DeliveryAgentAssign(BaseModel):
    delivery_agent_id: int

class TransporterAssign(BaseModel):
    transporter_id: int

class DeliveryOut(BaseModel):
    id: int
    order_id: int
    delivery_agent_id: Optional[int] = None
    delivery_agent_name: Optional[str] = None
    delivery_agent_phone: Optional[str] = None
    transporter_id: Optional[int] = None
    transporter_name: Optional[str] = None
    transporter_phone: Optional[str] = None
    status: str
    pickup_location: str
    delivery_location: str
    current_lat: Optional[float] = None
    current_lng: Optional[float] = None
    notes: Optional[str] = None
    assigned_at: Optional[datetime] = None
    delivered_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    location_events: List[LocationEventOut] = []
    order: Optional[OrderOut] = None

    class Config:
        from_attributes = True
