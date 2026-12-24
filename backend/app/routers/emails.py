from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import or_, func

from app.database import get_db
from app.models.user import User
from app.models.settings_email import EmailMessage
from app.schemas.settings_email import EmailSendRequest, EmailMessageOut
from app.services.auth import get_current_user
from app.services.email_service import send_email_message, sync_imap_inbox
from app.services.audit import log_audit

router = APIRouter(prefix="/emails", tags=["Email Messaging"])


def _format_email_out(m: EmailMessage) -> EmailMessageOut:
    return EmailMessageOut(
        id=m.id,
        sender_user_id=m.sender_user_id,
        recipient_user_id=m.recipient_user_id,
        sender_email=m.sender_email,
        recipient_email=m.recipient_email,
        sender_name=m.sender_user.full_name if m.sender_user else None,
        recipient_name=m.recipient_user.full_name if m.recipient_user else None,
        subject=m.subject,
        body_text=m.body_text,
        direction=m.direction,
        category=m.category,
        status=m.status,
        is_read=m.is_read,
        error_detail=m.error_detail,
        created_at=m.created_at,
    )


@router.get("/inbox", response_model=List[EmailMessageOut])
def get_email_inbox(
    box: Optional[str] = Query("all", description="inbox, sent, or all"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Returns sent & received email messages for the authenticated user (or system-wide for Admin).
    """
    user_email_lower = current_user.email.strip().lower()
    query = db.query(EmailMessage)

    if current_user.role == "admin" and box == "system":
        pass  # Admin can inspect all system emails when box=system
    elif box == "inbox":
        query = query.filter(
            or_(
                EmailMessage.recipient_user_id == current_user.id,
                func.lower(EmailMessage.recipient_email) == user_email_lower,
            )
        )
    elif box == "sent":
        query = query.filter(
            or_(
                EmailMessage.sender_user_id == current_user.id,
                func.lower(EmailMessage.sender_email) == user_email_lower,
            )
        )
    else:
        query = query.filter(
            or_(
                EmailMessage.recipient_user_id == current_user.id,
                func.lower(EmailMessage.recipient_email) == user_email_lower,
                EmailMessage.sender_user_id == current_user.id,
                func.lower(EmailMessage.sender_email) == user_email_lower,
            )
        )

    items = query.order_by(EmailMessage.created_at.desc()).limit(100).all()
    return [_format_email_out(m) for m in items]


@router.post("/send", response_model=EmailMessageOut)
def send_direct_email(
    req: EmailSendRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Allows authenticated users and admins to send real email messages via the
    configured system SMTP account (and stores it in the recipient's AGROCONNECT inbox).
    """
    res = send_email_message(
        db=db,
        recipient_email=req.recipient_email,
        subject=req.subject,
        body_text=req.body,
        reply_to=current_user.email,
        sender_user_id=current_user.id,
        category="ADMIN" if current_user.role == "admin" else "USER_MESSAGE",
        persist=True,
    )

    client_ip = request.client.host if request.client else "unknown"
    log_audit(
        db,
        action="EMAIL_SENT",
        user_id=current_user.id,
        resource=f"email/{res['record'].id}",
        details=f"Sent email '{req.subject[:50]}' to {req.recipient_email} ({res['status']})",
        ip_address=client_ip,
    )

    return _format_email_out(res["record"])


@router.put("/{id}/read", response_model=EmailMessageOut)
def mark_email_read(
    id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msg = db.query(EmailMessage).filter(EmailMessage.id == id).first()
    if not msg:
        raise HTTPException(status_code=404, detail="Email message not found")

    user_email_lower = current_user.email.strip().lower()
    is_participant = (
        current_user.role == "admin"
        or msg.recipient_user_id == current_user.id
        or msg.sender_user_id == current_user.id
        or msg.recipient_email.lower() == user_email_lower
        or msg.sender_email.lower() == user_email_lower
    )
    if not is_participant:
        raise HTTPException(status_code=403, detail="Unauthorized")

    msg.is_read = True
    db.commit()
    db.refresh(msg)
    return _format_email_out(msg)


@router.post("/sync")
def sync_received_emails(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Polls the configured IMAP inbox to fetch new external emails into AGROCONNECT.
    """
    return sync_imap_inbox(db=db, limit=25)
