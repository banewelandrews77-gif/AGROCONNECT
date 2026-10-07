from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class PaymentInitializeRequest(BaseModel):
    order_id: int
    callback_url: Optional[str] = None

class PaymentSplitOut(BaseModel):
    farmer_id: int
    subaccount_code: str
    farmer_share_pesewas: int
    farmer_share_ghs: float
    platform_fee_pesewas: int
    platform_fee_ghs: float
    settlement_status: str

    class Config:
        from_attributes = True

class PaymentInitializeResponse(BaseModel):
    authorization_url: str
    access_code: str
    reference: str
    amount_pesewas: int
    amount_ghs: float
    currency: str
    splits: List[PaymentSplitOut] = []

class PaymentVerifyResponse(BaseModel):
    reference: str
    status: str  # SUCCESSFUL, FAILED, PENDING
    amount_pesewas: int
    amount_ghs: float
    gateway_response: Optional[str] = None
    paid_at: Optional[datetime] = None
    order_id: int
    order_status: str

class FarmerSettlementOut(BaseModel):
    id: int
    order_id: int
    payment_reference: str
    subaccount_code: str
    farmer_share_pesewas: int
    farmer_share_ghs: float
    platform_fee_pesewas: int
    platform_fee_ghs: float
    settlement_status: str
    created_at: datetime
