from pydantic import BaseModel, field_validator
from typing import Optional, List
from datetime import datetime
from app.services.crypto import decrypt_value, mask_sensitive

class FarmerPaymentAccountCreate(BaseModel):
    business_name: str
    settlement_bank: str
    account_number: str
    subaccount_code: Optional[str] = None  # If already registered with Paystack

class FarmerPaymentAccountOut(BaseModel):
    id: int
    farmer_id: int
    provider: str
    subaccount_code: str
    business_name: str
    settlement_bank: str
    account_number: str
    currency: str
    verification_status: str
    is_active: bool
    created_at: Optional[datetime] = None

    @field_validator('settlement_bank', mode='before')
    @classmethod
    def decrypt_bank(cls, v):
        if isinstance(v, str) and v.startswith('enc:'):
            return decrypt_value(v)
        return v

    @field_validator('account_number', mode='before')
    @classmethod
    def mask_account_number(cls, v):
        if isinstance(v, str) and v.startswith('enc:'):
            return mask_sensitive(v, visible_end=4)
        return v

    class Config:
        from_attributes = True

class FarmerCreate(BaseModel):
    farm_name: str
    phone: Optional[str] = None
    location: str
    business_description: Optional[str] = None
    profile_image: Optional[str] = None

class FarmerUpdate(BaseModel):
    farm_name: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    business_description: Optional[str] = None
    profile_image: Optional[str] = None

class FarmerOut(BaseModel):
    id: int
    user_id: int
    farm_name: str
    phone: Optional[str] = None
    location: str
    business_description: Optional[str] = None
    profile_image: Optional[str] = None
    created_at: Optional[datetime] = None
    payment_account: Optional[FarmerPaymentAccountOut] = None

    @field_validator('phone', 'location', mode='before')
    @classmethod
    def decrypt_farmer_contact(cls, v):
        if isinstance(v, str) and v.startswith('enc:'):
            return decrypt_value(v)
        return v

    class Config:
        from_attributes = True
