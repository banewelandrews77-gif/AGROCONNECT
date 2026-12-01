import time
import uuid
from datetime import datetime, timezone
from typing import List, Optional, Dict
from fastapi import APIRouter, Depends, HTTPException, status, Request, WebSocket, WebSocketDisconnect, Query
from sqlalchemy.orm import Session

from app.database import get_db, SessionLocal
from app.models.user import User
from app.models.farmer import Farmer
from app.models.product import Product
from app.models.live import (
    LiveStream,
    LiveStreamProduct,
    LiveStreamComment,
    LiveStreamViewer,
    LiveStreamReport,
)
from app.schemas.live import (
    LiveStreamCreate,
    LiveStreamOut,
    LiveTokenResponse,
    LiveProductAttach,
    LiveCommentCreate,
    LiveCommentOut,
    LiveReportCreate,
    LiveReportOut,
)
from app.routers.products import format_product_out
from app.services.auth import get_current_user, get_optional_current_user, require_roles
from app.services.audit import log_audit
from app.services.live_manager import (
    issue_stream_token,
    verify_stream_token,
    get_public_provider_config,
    live_room_manager,
)

router = APIRouter(prefix="/live", tags=["AGROCONNECT Live"])

# Simple per-user comment rate limit timestamps (user_id -> last timestamp)
_comment_rate_cache: Dict[int, float] = {}


def format_stream_out(stream: LiveStream, db: Session) -> LiveStreamOut:
    attached = []
    for link in stream.attached_products:
        if link.product and link.product.availability_status == "available" and link.product.approval_status == "APPROVED":
            attached.append(format_product_out(link.product, db))

    visible_comments = sum(1 for c in stream.comments if c.moderation_status == "VISIBLE")
    live_ws_viewers = live_room_manager.get_viewer_count(stream.id)
    viewer_count = max(stream.viewer_count or 0, live_ws_viewers)

    return LiveStreamOut(
        id=stream.id,
        farmer_id=stream.farmer_id,
        farmer_user_id=stream.farmer.user_id if stream.farmer else 0,
        farm_name=stream.farmer.farm_name if stream.farmer else "AGROCONNECT Farmer",
        farmer_location=stream.farmer.location if stream.farmer else "Ghana",
        farmer_is_suspended=bool(stream.farmer.is_live_suspended) if stream.farmer else False,
        title=stream.title,
        description=stream.description,
        channel_name=stream.channel_name,
        provider=stream.provider,
        status=stream.status,
        thumbnail_url=stream.thumbnail_url,
        scheduled_start_at=stream.scheduled_start_at,
        started_at=stream.started_at,
        ended_at=stream.ended_at,
        replay_url=stream.replay_url,
        viewer_count=viewer_count,
        comment_count=visible_comments,
        created_at=stream.created_at,
        attached_products=attached,
    )


def format_comment_out(c: LiveStreamComment) -> LiveCommentOut:
    return LiveCommentOut(
        id=c.id,
        stream_id=c.stream_id,
        user_id=c.user_id,
        sender_name=c.user.full_name if c.user else "Buyer",
        sender_role=c.user.role if c.user else "buyer",
        text=c.text,
        moderation_status=c.moderation_status,
        created_at=c.created_at,
    )


@router.post("/streams", response_model=LiveStreamOut, status_code=status.HTTP_201_CREATED)
def create_live_stream(
    stream_in: LiveStreamCreate,
    request: Request,
    current_user: User = Depends(require_roles(["farmer", "admin"])),
    db: Session = Depends(get_db),
):
    """
    LS-FR-001: Create a live-session record for an eligible farmer.
    """
    farmer = db.query(Farmer).filter(Farmer.user_id == current_user.id).first()
    if not farmer:
        raise HTTPException(status_code=400, detail="Farmer profile is required to host live broadcasts.")

    if farmer.is_live_suspended:
        raise HTTPException(
            status_code=403,
            detail="Your live streaming privileges are currently suspended. Contact platform administration."
        )

    provider, _ = get_public_provider_config()
    channel_name = f"agro_live_{farmer.id}_{uuid.uuid4().hex[:8]}"

    stream = LiveStream(
        farmer_id=farmer.id,
        title=stream_in.title.strip(),
        description=stream_in.description.strip() if stream_in.description else None,
        channel_name=channel_name,
        provider=provider,
        status="CREATED",
        thumbnail_url=stream_in.thumbnail_url,
        scheduled_start_at=stream_in.scheduled_start_at,
    )
    db.add(stream)
    db.flush()

    # Attach eligible initial products owned by this farmer
    if stream_in.product_ids:
        for pid in set(stream_in.product_ids):
            prod = db.query(Product).filter(Product.id == pid, Product.farmer_id == farmer.id).first()
            if prod and prod.availability_status == "available" and prod.approval_status == "APPROVED":
                db.add(LiveStreamProduct(stream_id=stream.id, product_id=prod.id))

    db.commit()
    db.refresh(stream)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(
        db,
        action="LIVE_STREAM_CREATED",
        user_id=current_user.id,
        resource=f"live_stream/{stream.id}",
        details=f"Created live session '{stream.title}'",
        ip_address=client_ip,
    )

    return format_stream_out(stream, db)


@router.get("/streams", response_model=List[LiveStreamOut])
def list_live_streams(
    status_filter: Optional[str] = Query("LIVE", alias="status"),
    limit: int = Query(20, ge=1, le=50),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    """
    LS-FR-005: Discover live sessions (defaults to currently LIVE broadcasts).
    """
    query = db.query(LiveStream)
    if status_filter and status_filter.upper() != "ALL":
        query = query.filter(LiveStream.status == status_filter.upper())

    streams = (
        query.order_by(LiveStream.started_at.desc(), LiveStream.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [format_stream_out(s, db) for s in streams]


@router.get("/streams/{stream_id}", response_model=LiveStreamOut)
def get_live_stream(stream_id: int, db: Session = Depends(get_db)):
    stream = db.query(LiveStream).filter(LiveStream.id == stream_id).first()
    if not stream:
        raise HTTPException(status_code=404, detail="Live session not found")
    return format_stream_out(stream, db)


@router.post("/streams/{stream_id}/start", response_model=LiveTokenResponse)
async def start_live_stream(
    stream_id: int,
    request: Request,
    current_user: User = Depends(require_roles(["farmer", "admin"])),
    db: Session = Depends(get_db),
):
    """
    LS-FR-002 & LS-FR-003: Validate host permissions, transition session to LIVE,
    and issue short-lived host streaming credentials.
    """
    stream = db.query(LiveStream).filter(LiveStream.id == stream_id).first()
    if not stream:
        raise HTTPException(status_code=404, detail="Live session not found")

    if current_user.role != "admin" and (not stream.farmer or stream.farmer.user_id != current_user.id):
        raise HTTPException(status_code=403, detail="Only the session owner may start this broadcast")

    if stream.farmer and stream.farmer.is_live_suspended:
        raise HTTPException(status_code=403, detail="Streaming privileges suspended by moderator")

    if stream.status in ("ENDED", "TERMINATED"):
        raise HTTPException(status_code=400, detail=f"Cannot start a session that is already {stream.status}")

    stream.status = "LIVE"
    if not stream.started_at:
        stream.started_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(stream)

    token, expires_at = issue_stream_token(
        stream_id=stream.id,
        channel_name=stream.channel_name,
        uid=current_user.id,
        role="host",
    )
    provider, agora_app_id = get_public_provider_config()

    client_ip = request.client.host if request.client else "unknown"
    log_audit(
        db,
        action="LIVE_STREAM_STARTED",
        user_id=current_user.id,
        resource=f"live_stream/{stream.id}",
        details=f"Started live broadcast '{stream.title}'",
        ip_address=client_ip,
    )

    return LiveTokenResponse(
        stream_id=stream.id,
        channel_name=stream.channel_name,
        provider=provider,
        role="host",
        uid=current_user.id,
        token=token,
        expires_at=expires_at,
        can_publish=True,
        agora_app_id=agora_app_id,
    )


@router.post("/streams/{stream_id}/join", response_model=LiveTokenResponse)
async def join_live_stream(
    stream_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    LS-FR-004 & LS-FR-003: Authenticated viewer joins active stream in audience-only mode.
    """
    stream = db.query(LiveStream).filter(LiveStream.id == stream_id).first()
    if not stream:
        raise HTTPException(status_code=404, detail="Live session not found")

    if stream.status != "LIVE":
        raise HTTPException(status_code=400, detail="This broadcast is not currently live")

    # Record active viewer participation
    active_viewer = db.query(LiveStreamViewer).filter(
        LiveStreamViewer.stream_id == stream.id,
        LiveStreamViewer.user_id == current_user.id,
        LiveStreamViewer.left_at == None,
    ).first()
    if not active_viewer:
        db.add(LiveStreamViewer(stream_id=stream.id, user_id=current_user.id))
        db.flush()

    active_count = db.query(LiveStreamViewer).filter(
        LiveStreamViewer.stream_id == stream.id,
        LiveStreamViewer.left_at == None,
    ).count()
    stream.viewer_count = active_count
    db.commit()

    token, expires_at = issue_stream_token(
        stream_id=stream.id,
        channel_name=stream.channel_name,
        uid=current_user.id,
        role="audience",
    )
    provider, agora_app_id = get_public_provider_config()

    await live_room_manager.broadcast_room(stream.id, {
        "type": "viewer_count",
        "viewer_count": max(active_count, live_room_manager.get_viewer_count(stream.id)),
    })

    return LiveTokenResponse(
        stream_id=stream.id,
        channel_name=stream.channel_name,
        provider=provider,
        role="audience",
        uid=current_user.id,
        token=token,
        expires_at=expires_at,
        can_publish=False,
        agora_app_id=agora_app_id,
    )


@router.post("/streams/{stream_id}/leave")
async def leave_live_stream(
    stream_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stream = db.query(LiveStream).filter(LiveStream.id == stream_id).first()
    if not stream:
        raise HTTPException(status_code=404, detail="Live session not found")

    active_viewers = db.query(LiveStreamViewer).filter(
        LiveStreamViewer.stream_id == stream.id,
        LiveStreamViewer.user_id == current_user.id,
        LiveStreamViewer.left_at == None,
    ).all()
    now = datetime.now(timezone.utc)
    for v in active_viewers:
        v.left_at = now
    db.flush()

    active_count = db.query(LiveStreamViewer).filter(
        LiveStreamViewer.stream_id == stream.id,
        LiveStreamViewer.left_at == None,
    ).count()
    stream.viewer_count = active_count
    db.commit()

    await live_room_manager.broadcast_room(stream.id, {
        "type": "viewer_count",
        "viewer_count": active_count,
    })

    return {"viewer_count": active_count}


@router.post("/streams/{stream_id}/end", response_model=LiveStreamOut)
async def end_live_stream(
    stream_id: int,
    request: Request,
    current_user: User = Depends(require_roles(["farmer", "admin"])),
    db: Session = Depends(get_db),
):
    """
    LS-FR-011: Host or authorized administrator ends a live session.
    """
    stream = db.query(LiveStream).filter(LiveStream.id == stream_id).first()
    if not stream:
        raise HTTPException(status_code=404, detail="Live session not found")

    is_owner = stream.farmer and stream.farmer.user_id == current_user.id
    if current_user.role != "admin" and not is_owner:
        raise HTTPException(status_code=403, detail="Only the session owner or an administrator can end this stream")

    new_status = "TERMINATED" if (current_user.role == "admin" and not is_owner) else "ENDED"
    stream.status = new_status
    stream.ended_at = datetime.now(timezone.utc)

    # Mark remaining active viewers as left
    db.query(LiveStreamViewer).filter(
        LiveStreamViewer.stream_id == stream.id,
        LiveStreamViewer.left_at == None,
    ).update({"left_at": stream.ended_at})

    db.commit()
    db.refresh(stream)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(
        db,
        action="LIVE_STREAM_ENDED",
        user_id=current_user.id,
        resource=f"live_stream/{stream.id}",
        details=f"Live session '{stream.title}' marked {new_status}",
        ip_address=client_ip,
    )

    await live_room_manager.broadcast_room(stream.id, {
        "type": "stream_ended",
        "status": new_status,
        "stream_id": stream.id,
    })

    return format_stream_out(stream, db)


@router.post("/streams/{stream_id}/products", response_model=LiveStreamOut)
async def attach_product_to_stream(
    stream_id: int,
    prod_attach: LiveProductAttach,
    current_user: User = Depends(require_roles(["farmer", "admin"])),
    db: Session = Depends(get_db),
):
    """
    LS-FR-007: Attach farmer's own active & approved product to a live session.
    """
    stream = db.query(LiveStream).filter(LiveStream.id == stream_id).first()
    if not stream:
        raise HTTPException(status_code=404, detail="Live session not found")

    if current_user.role != "admin" and (not stream.farmer or stream.farmer.user_id != current_user.id):
        raise HTTPException(status_code=403, detail="Only the host farmer may attach products to this stream")

    product = db.query(Product).filter(Product.id == prod_attach.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    if product.farmer_id != stream.farmer_id:
        raise HTTPException(status_code=403, detail="Farmers may only attach their own products to a stream")

    if product.availability_status != "available" or product.quantity <= 0:
        raise HTTPException(status_code=400, detail="Only available, in-stock products can be attached")

    if product.approval_status != "APPROVED":
        raise HTTPException(status_code=400, detail="Product must be approved by Admin before featuring in a live stream")

    existing = db.query(LiveStreamProduct).filter(
        LiveStreamProduct.stream_id == stream.id,
        LiveStreamProduct.product_id == product.id,
    ).first()
    if not existing:
        db.add(LiveStreamProduct(stream_id=stream.id, product_id=product.id))
        db.commit()
        db.refresh(stream)

    out = format_stream_out(stream, db)
    await live_room_manager.broadcast_room(stream.id, {
        "type": "products_updated",
        "attached_products": [p.model_dump(mode="json") for p in out.attached_products],
    })
    return out


@router.delete("/streams/{stream_id}/products/{product_id}", response_model=LiveStreamOut)
async def detach_product_from_stream(
    stream_id: int,
    product_id: int,
    current_user: User = Depends(require_roles(["farmer", "admin"])),
    db: Session = Depends(get_db),
):
    stream = db.query(LiveStream).filter(LiveStream.id == stream_id).first()
    if not stream:
        raise HTTPException(status_code=404, detail="Live session not found")

    if current_user.role != "admin" and (not stream.farmer or stream.farmer.user_id != current_user.id):
        raise HTTPException(status_code=403, detail="Only the host farmer or admin may remove attached products")

    link = db.query(LiveStreamProduct).filter(
        LiveStreamProduct.stream_id == stream.id,
        LiveStreamProduct.product_id == product_id,
    ).first()
    if link:
        db.delete(link)
        db.commit()
        db.refresh(stream)

    out = format_stream_out(stream, db)
    await live_room_manager.broadcast_room(stream.id, {
        "type": "products_updated",
        "attached_products": [p.model_dump(mode="json") for p in out.attached_products],
    })
    return out


@router.get("/streams/{stream_id}/comments", response_model=List[LiveCommentOut])
def get_stream_comments(
    stream_id: int,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """
    LS-FR-006: Retrieve paginated live comments (moderated comments hidden from non-admins).
    """
    stream = db.query(LiveStream).filter(LiveStream.id == stream_id).first()
    if not stream:
        raise HTTPException(status_code=404, detail="Live session not found")

    query = db.query(LiveStreamComment).filter(LiveStreamComment.stream_id == stream_id)
    if not current_user or current_user.role != "admin":
        query = query.filter(LiveStreamComment.moderation_status == "VISIBLE")

    comments = (
        query.order_by(LiveStreamComment.created_at.asc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [format_comment_out(c) for c in comments]


@router.post("/streams/{stream_id}/comments", response_model=LiveCommentOut, status_code=status.HTTP_201_CREATED)
async def post_stream_comment(
    stream_id: int,
    comment_in: LiveCommentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    LS-FR-006: Submit a validated live text comment during an active session.
    """
    stream = db.query(LiveStream).filter(LiveStream.id == stream_id).first()
    if not stream:
        raise HTTPException(status_code=404, detail="Live session not found")

    if stream.status != "LIVE":
        raise HTTPException(status_code=400, detail="Comments can only be posted during an active LIVE broadcast")

    clean_text = comment_in.text.strip()
    if not clean_text:
        raise HTTPException(status_code=400, detail="Comment cannot be empty")

    # Lightweight per-user flood rate check (1 comment per 0.8 seconds)
    now_ts = time.time()
    last_ts = _comment_rate_cache.get(current_user.id, 0.0)
    if now_ts - last_ts < 0.8:
        raise HTTPException(status_code=429, detail="You are sending comments too quickly. Please wait a moment.")
    _comment_rate_cache[current_user.id] = now_ts

    comment = LiveStreamComment(
        stream_id=stream.id,
        user_id=current_user.id,
        text=clean_text,
        moderation_status="VISIBLE",
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)

    out = format_comment_out(comment)
    await live_room_manager.broadcast_room(stream.id, {
        "type": "new_comment",
        "comment": out.model_dump(mode="json"),
    })
    return out


@router.post("/streams/{stream_id}/reports", response_model=LiveReportOut, status_code=status.HTTP_201_CREATED)
def report_stream_or_comment(
    stream_id: int,
    report_in: LiveReportCreate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    LS-FR-012: Report an inappropriate live session or comment for moderator review.
    """
    stream = db.query(LiveStream).filter(LiveStream.id == stream_id).first()
    if not stream:
        raise HTTPException(status_code=404, detail="Live session not found")

    if report_in.comment_id:
        comment = db.query(LiveStreamComment).filter(
            LiveStreamComment.id == report_in.comment_id,
            LiveStreamComment.stream_id == stream_id,
        ).first()
        if not comment:
            raise HTTPException(status_code=404, detail="Reported comment not found in this stream")

    report = LiveStreamReport(
        stream_id=stream.id,
        comment_id=report_in.comment_id,
        reporter_id=current_user.id,
        reason=report_in.reason.strip(),
        status="OPEN",
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(
        db,
        action="LIVE_REPORT_SUBMITTED",
        user_id=current_user.id,
        resource=f"live_stream/{stream.id}",
        details=f"Report #{report.id} filed: {report.reason[:80]}",
        ip_address=client_ip,
    )

    return LiveReportOut(
        id=report.id,
        stream_id=report.stream_id,
        stream_title=stream.title,
        farmer_id=stream.farmer_id,
        farm_name=stream.farmer.farm_name if stream.farmer else None,
        comment_id=report.comment_id,
        comment_text=report.comment.text if report.comment else None,
        reporter_id=report.reporter_id,
        reporter_name=current_user.full_name,
        reason=report.reason,
        status=report.status,
        created_at=report.created_at,
    )


@router.websocket("/ws/{stream_id}")
async def live_stream_websocket(
    websocket: WebSocket,
    stream_id: int,
    stream_token: str = Query(...),
):
    """
    WebSocket endpoint for real-time live room updates & WebRTC host->audience signaling.
    Strictly validates server-issued short-lived stream_token and rejects expired/invalid tokens.
    Uses unique conn_id per socket so multiple tabs/devices never overwrite each other.
    """
    payload = verify_stream_token(stream_token, expected_stream_id=stream_id)
    if not payload:
        await websocket.close(code=4001)
        return

    user_id = int(payload["uid"])
    role = payload["role"]
    conn_id = uuid.uuid4().hex[:12]

    await live_room_manager.connect(stream_id, conn_id, user_id, role, websocket)

    # Tell participant their own conn_id and current host media state
    host_entry = live_room_manager.get_host_entry(stream_id)
    await websocket.send_json({
        "type": "welcome",
        "conn_id": conn_id,
        "role": role,
        "host_online": host_entry is not None,
        "host_has_video": bool(host_entry and host_entry.get("has_video")),
        "host_has_audio": bool(host_entry and host_entry.get("has_audio")),
    })

    # Sync viewer count when participant connects
    viewer_count = live_room_manager.get_viewer_count(stream_id)
    await live_room_manager.broadcast_room(stream_id, {
        "type": "viewer_count",
        "viewer_count": viewer_count,
    })

    # If a buyer/audience joined, notify host so host can initiate WebRTC offer
    if role == "audience":
        host_ws = live_room_manager.get_host_ws(stream_id)
        if host_ws:
            try:
                await host_ws.send_json({
                    "type": "viewer_ready",
                    "viewer_conn_id": conn_id,
                    "viewer_id": user_id,
                })
            except Exception:
                pass
    elif role == "host":
        # Notify all waiting viewers that host broadcaster is online
        await live_room_manager.broadcast_room(stream_id, {
            "type": "host_online",
            "host_conn_id": conn_id,
            "host_id": user_id,
        })

    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")

            # Enforce audience-only restriction: viewers cannot broadcast host signals
            if msg_type == "webrtc_offer":
                if role != "host":
                    await websocket.send_json({"type": "error", "detail": "Audience members cannot publish video/audio"})
                    continue
                target_conn_id = data.get("target_conn_id")
                if target_conn_id:
                    await live_room_manager.send_to_conn(stream_id, str(target_conn_id), {
                        "type": "webrtc_offer",
                        "from_conn_id": conn_id,
                        "from_user_id": user_id,
                        "sdp": data.get("sdp"),
                    })

            elif msg_type == "webrtc_answer":
                target_conn_id = data.get("target_conn_id")
                if target_conn_id:
                    await live_room_manager.send_to_conn(stream_id, str(target_conn_id), {
                        "type": "webrtc_answer",
                        "from_conn_id": conn_id,
                        "from_user_id": user_id,
                        "sdp": data.get("sdp"),
                    })

            elif msg_type == "webrtc_ice":
                target_conn_id = data.get("target_conn_id")
                if target_conn_id:
                    await live_room_manager.send_to_conn(stream_id, str(target_conn_id), {
                        "type": "webrtc_ice",
                        "from_conn_id": conn_id,
                        "from_user_id": user_id,
                        "candidate": data.get("candidate"),
                    })

            elif msg_type == "host_media_status" and role == "host":
                has_video = bool(data.get("has_video"))
                has_audio = bool(data.get("has_audio"))
                live_room_manager.set_host_media_status(stream_id, conn_id, has_video, has_audio)
                await live_room_manager.broadcast_room(stream_id, {
                    "type": "host_media_status",
                    "has_video": has_video,
                    "has_audio": has_audio,
                })

            elif msg_type == "viewer_ready" and role == "audience":
                host_ws = live_room_manager.get_host_ws(stream_id)
                if host_ws:
                    try:
                        await host_ws.send_json({
                            "type": "viewer_ready",
                            "viewer_conn_id": conn_id,
                            "viewer_id": user_id,
                        })
                    except Exception:
                        pass

    except WebSocketDisconnect:
        pass
    finally:
        live_room_manager.disconnect(stream_id, conn_id)
        if role == "host":
            await live_room_manager.broadcast_room(stream_id, {
                "type": "host_offline",
            })
        updated_count = live_room_manager.get_viewer_count(stream_id)
        await live_room_manager.broadcast_room(stream_id, {
            "type": "viewer_count",
            "viewer_count": updated_count,
        })
