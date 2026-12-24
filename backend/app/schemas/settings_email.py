from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime


class PaystackIntegrationUpdate(BaseModel):
    public_key: Optional[str] = None
    secret_key: Optional[str] = None
    commission_percent: Optional[float] = Field(None, ge=0.0, le=50.0)
    business_name: Optional[str] = None
    settlement_bank: Optional[str] = None
    account_number: Optional[str] = None


class EmailIntegrationUpdate(BaseModel):
    smtp_host: Optional[str] = None
    smtp_port: Optional[int] = Field(None, ge=1, le=65535)
    smtp_user: Optional[str] = None
    smtp_password: Optional[str] = None
    imap_host: Optional[str] = None
    imap_port: Optional[int] = Field(None, ge=1, le=65535)
    from_email: Optional[str] = None
    from_name: Optional[str] = None
    enabled: Optional[bool] = None


class IntegrationStatusOut(BaseModel):
    paystack_configured: bool
    paystack_mode: str  # "live" | "test" | "sandbox"
    paystack_public_key: str
    paystack_secret_key_masked: str
    platform_commission_percent: float
    paystack_business_name: str
    paystack_settlement_bank: str
    paystack_account_number_masked: str
    email_configured: bool
    email_enabled: bool
    smtp_host: str
    smtp_port: int
    smtp_user: str
    smtp_password_configured: bool
    imap_host: str
    imap_port: int
    emails_from_email: str
    emails_from_name: str


class TestEmailRequest(BaseModel):
    recipient_email: EmailStr


class EmailSendRequest(BaseModel):
    recipient_email: EmailStr
    subject: str = Field(..., min_length=1, max_length=255)
    body: str = Field(..., min_length=1, max_length=10000)


class EmailMessageOut(BaseModel):
    id: int
    sender_user_id: Optional[int] = None
    recipient_user_id: Optional[int] = None
    sender_email: str
    recipient_email: str
    sender_name: Optional[str] = None
    recipient_name: Optional[str] = None
    subject: str
    body_text: str
    direction: str
    category: str
    status: str
    is_read: bool
    error_detail: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
