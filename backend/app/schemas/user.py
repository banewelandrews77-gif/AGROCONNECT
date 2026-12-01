from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional
from datetime import datetime
from app.services.crypto import decrypt_value

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone_number: Optional[str] = None
    location: Optional[str] = None

class AdminUserUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone_number: Optional[str] = None
    role: Optional[str] = None
    location: Optional[str] = None
    national_id: Optional[str] = None
    is_active: Optional[bool] = None
    is_verified: Optional[bool] = None

class UserOut(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    phone_number: Optional[str] = None
    role: str
    location: Optional[str] = None
    national_id: Optional[str] = None
    is_verified: bool = False
    is_active: bool
    created_at: Optional[datetime] = None

    @field_validator('phone_number', 'location', 'national_id', mode='before')
    @classmethod
    def decrypt_sensitive_fields(cls, v):
        if isinstance(v, str) and v.startswith('enc:'):
            return decrypt_value(v)
        return v

    class Config:
        from_attributes = True
