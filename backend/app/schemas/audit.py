from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class AuditLogOut(BaseModel):
    id: int
    user_id: Optional[int] = None
    user_email: Optional[str] = None
    action: str
    resource: Optional[str] = None
    ip_address: Optional[str] = None
    details: Optional[str] = None
    status: str
    timestamp: datetime

    class Config:
        from_attributes = True
