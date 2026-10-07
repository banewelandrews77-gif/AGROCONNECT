from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class MessageCreate(BaseModel):
    text: str

class MessageOut(BaseModel):
    id: int
    conversation_id: int
    sender_id: int
    text: str
    is_read: bool
    created_at: datetime
    sender_name: Optional[str] = None

    class Config:
        from_attributes = True

class ConversationCreate(BaseModel):
    farmer_id: int

class ConversationOut(BaseModel):
    id: int
    buyer_id: int
    farmer_id: int
    buyer_name: Optional[str] = None
    farmer_name: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    last_message: Optional[MessageOut] = None

    class Config:
        from_attributes = True
