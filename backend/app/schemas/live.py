from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from app.schemas.product import ProductOut

class LiveStreamCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    description: Optional[str] = Field(None, max_length=2000)
    thumbnail_url: Optional[str] = None
    scheduled_start_at: Optional[datetime] = None
    product_ids: Optional[List[int]] = None

class LiveProductAttach(BaseModel):
    product_id: int

class LiveCommentCreate(BaseModel):
    text: str = Field(..., min_length=1, max_length=500)

class LiveCommentOut(BaseModel):
    id: int
    stream_id: int
    user_id: int
    sender_name: str
    sender_role: str
    text: str
    moderation_status: str
    created_at: datetime

    class Config:
        from_attributes = True

class LiveStreamOut(BaseModel):
    id: int
    farmer_id: int
    farmer_user_id: int
    farm_name: str
    farmer_location: str
    farmer_is_suspended: bool = False
    title: str
    description: Optional[str] = None
    channel_name: str
    provider: str
    status: str
    thumbnail_url: Optional[str] = None
    scheduled_start_at: Optional[datetime] = None
    started_at: Optional[datetime] = None
    ended_at: Optional[datetime] = None
    replay_url: Optional[str] = None
    viewer_count: int = 0
    comment_count: int = 0
    created_at: Optional[datetime] = None
    attached_products: List[ProductOut] = []

    class Config:
        from_attributes = True

class LiveTokenResponse(BaseModel):
    stream_id: int
    channel_name: str
    provider: str
    role: str  # "host" or "audience"
    uid: int
    token: str
    expires_at: datetime
    can_publish: bool
    agora_app_id: Optional[str] = None

class LiveReportCreate(BaseModel):
    comment_id: Optional[int] = None
    reason: str = Field(..., min_length=3, max_length=1000)

class LiveReportOut(BaseModel):
    id: int
    stream_id: int
    stream_title: Optional[str] = None
    farmer_id: Optional[int] = None
    farm_name: Optional[str] = None
    comment_id: Optional[int] = None
    comment_text: Optional[str] = None
    reporter_id: int
    reporter_name: Optional[str] = None
    reason: str
    status: str
    moderator_id: Optional[int] = None
    resolution_notes: Optional[str] = None
    resolved_at: Optional[datetime] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class LiveModerationAction(BaseModel):
    status: str = Field(..., description="REVIEWED, RESOLVED, or DISMISSED")
    resolution_notes: Optional[str] = None
    hide_comment: bool = False
    end_stream: bool = False
    suspend_farmer: bool = False
