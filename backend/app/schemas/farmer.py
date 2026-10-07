from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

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

    class Config:
        from_attributes = True
