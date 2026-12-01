from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

class LiveStream(Base):
    __tablename__ = "live_streams"

    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey("farmers.id"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    channel_name = Column(String(120), unique=True, nullable=False, index=True)
    provider = Column(String(50), default="webrtc_signaling", nullable=False)
    status = Column(String(30), default="CREATED", nullable=False, index=True)  # CREATED, LIVE, ENDED, TERMINATED
    thumbnail_url = Column(String(500), nullable=True)
    scheduled_start_at = Column(DateTime(timezone=True), nullable=True)
    started_at = Column(DateTime(timezone=True), nullable=True)
    ended_at = Column(DateTime(timezone=True), nullable=True)
    replay_url = Column(String(500), nullable=True)
    viewer_count = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    farmer = relationship("Farmer", backref="live_streams")
    attached_products = relationship("LiveStreamProduct", back_populates="stream", cascade="all, delete-orphan")
    comments = relationship("LiveStreamComment", back_populates="stream", cascade="all, delete-orphan")
    viewers = relationship("LiveStreamViewer", back_populates="stream", cascade="all, delete-orphan")
    reports = relationship("LiveStreamReport", back_populates="stream", cascade="all, delete-orphan")


class LiveStreamProduct(Base):
    __tablename__ = "live_stream_products"

    id = Column(Integer, primary_key=True, index=True)
    stream_id = Column(Integer, ForeignKey("live_streams.id"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False, index=True)
    attached_at = Column(DateTime(timezone=True), server_default=func.now())

    stream = relationship("LiveStream", back_populates="attached_products")
    product = relationship("Product")


class LiveStreamComment(Base):
    __tablename__ = "live_stream_comments"

    id = Column(Integer, primary_key=True, index=True)
    stream_id = Column(Integer, ForeignKey("live_streams.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    text = Column(Text, nullable=False)
    moderation_status = Column(String(30), default="VISIBLE", nullable=False)  # VISIBLE, HIDDEN
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    stream = relationship("LiveStream", back_populates="comments")
    user = relationship("User")


class LiveStreamViewer(Base):
    __tablename__ = "live_stream_viewers"

    id = Column(Integer, primary_key=True, index=True)
    stream_id = Column(Integer, ForeignKey("live_streams.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    joined_at = Column(DateTime(timezone=True), server_default=func.now())
    left_at = Column(DateTime(timezone=True), nullable=True)

    stream = relationship("LiveStream", back_populates="viewers")
    user = relationship("User")


class LiveStreamReport(Base):
    __tablename__ = "live_stream_reports"

    id = Column(Integer, primary_key=True, index=True)
    stream_id = Column(Integer, ForeignKey("live_streams.id"), nullable=False, index=True)
    comment_id = Column(Integer, ForeignKey("live_stream_comments.id"), nullable=True)
    reporter_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    reason = Column(Text, nullable=False)
    status = Column(String(30), default="OPEN", nullable=False)  # OPEN, REVIEWED, RESOLVED, DISMISSED
    moderator_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    resolution_notes = Column(Text, nullable=True)
    resolved_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    stream = relationship("LiveStream", back_populates="reports")
    comment = relationship("LiveStreamComment")
    reporter = relationship("User", foreign_keys=[reporter_id])
    moderator = relationship("User", foreign_keys=[moderator_id])
