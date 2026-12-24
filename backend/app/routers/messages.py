from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.database import get_db, SessionLocal
from app.models.user import User
from app.models.farmer import Farmer
from app.models.message import Conversation, Message
from app.schemas.message import (
    ConversationCreate,
    ConversationOut,
    MessageCreate,
    MessageOut
)
from app.services.auth import get_current_user
from app.services.websocket import ws_manager
from app.services.email_service import send_email_message

router = APIRouter(prefix="", tags=["Messaging"])

def format_conversation_out(conv: Conversation) -> ConversationOut:
    last_msg = conv.messages[-1] if conv.messages else None
    last_msg_out = None
    if last_msg:
        last_msg_out = MessageOut(
            id=last_msg.id,
            conversation_id=last_msg.conversation_id,
            sender_id=last_msg.sender_id,
            text=last_msg.text,
            is_read=last_msg.is_read,
            created_at=last_msg.created_at,
            sender_name=last_msg.sender.full_name if last_msg.sender else "User"
        )

    return ConversationOut(
        id=conv.id,
        buyer_id=conv.buyer_id,
        farmer_id=conv.farmer_id,
        buyer_name=conv.buyer.full_name if conv.buyer else None,
        farmer_name=conv.farmer.farm_name if conv.farmer else None,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        last_message=last_msg_out
    )

@router.get("/conversations", response_model=List[ConversationOut])
def get_conversations(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role == "farmer":
        farmer = db.query(Farmer).filter(Farmer.user_id == current_user.id).first()
        if not farmer:
            return []
        conversations = db.query(Conversation).filter(Conversation.farmer_id == farmer.id).order_by(Conversation.updated_at.desc()).all()
    else:
        conversations = db.query(Conversation).filter(Conversation.buyer_id == current_user.id).order_by(Conversation.updated_at.desc()).all()

    return [format_conversation_out(c) for c in conversations]

@router.post("/conversations", response_model=ConversationOut)
def start_conversation(
    conv_in: ConversationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    farmer = db.query(Farmer).filter(Farmer.id == conv_in.farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")

    existing_conv = db.query(Conversation).filter(
        Conversation.buyer_id == current_user.id,
        Conversation.farmer_id == farmer.id
    ).first()

    if existing_conv:
        return format_conversation_out(existing_conv)

    conv = Conversation(
        buyer_id=current_user.id,
        farmer_id=farmer.id
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)

    return format_conversation_out(conv)

def _assert_conversation_access(conv: Conversation, current_user: User) -> None:
    if current_user.role == "admin":
        return
    if conv.buyer_id == current_user.id:
        return
    if conv.farmer and conv.farmer.user_id == current_user.id:
        return
    raise HTTPException(status_code=403, detail="Unauthorized to access this conversation")


@router.get("/conversations/{id}/messages", response_model=List[MessageOut])
def get_messages(
    id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    conv = db.query(Conversation).filter(Conversation.id == id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    _assert_conversation_access(conv, current_user)

    # Mark unread messages as read
    for msg in conv.messages:
        if msg.sender_id != current_user.id:
            msg.is_read = True
    db.commit()

    return [
        MessageOut(
            id=m.id,
            conversation_id=m.conversation_id,
            sender_id=m.sender_id,
            text=m.text,
            is_read=m.is_read,
            created_at=m.created_at,
            sender_name=m.sender.full_name if m.sender else "User"
        )
        for m in conv.messages
    ]

@router.post("/conversations/{id}/messages", response_model=MessageOut)
async def send_message(
    id: int,
    msg_in: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    conv = db.query(Conversation).filter(Conversation.id == id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    _assert_conversation_access(conv, current_user)

    msg = Message(
        conversation_id=conv.id,
        sender_id=current_user.id,
        text=msg_in.text,
        is_read=False
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    # Determine recipient user ID
    recipient_user_id = conv.farmer.user_id if current_user.id == conv.buyer_id else conv.buyer_id

    # Broadcast via WebSocket if recipient is online
    await ws_manager.send_personal_message(
        {
            "event": "new_message",
            "conversation_id": conv.id,
            "sender_id": current_user.id,
            "sender_name": current_user.full_name,
            "text": msg.text,
            "created_at": msg.created_at.isoformat()
        },
        recipient_user_id
    )

    # Also dispatch email notification / copy to recipient's email inbox
    try:
        recipient_user = db.query(User).filter(User.id == recipient_user_id).first()
        if recipient_user and recipient_user.email:
            send_email_message(
                db=db,
                recipient_email=recipient_user.email,
                recipient_user_id=recipient_user.id,
                sender_user_id=current_user.id,
                reply_to=current_user.email,
                subject=f"New message from {current_user.full_name} on AGROCONNECT",
                body_text=(
                    f"Hello {recipient_user.full_name},\n\n"
                    f"{current_user.full_name} sent you a message on AGROCONNECT:\n\n"
                    f"\"{msg.text}\"\n\n"
                    f"You can reply directly in the AGROCONNECT Messages & Email Inbox or reply to this email."
                ),
                category="USER_MESSAGE",
            )
    except Exception:
        pass

    return MessageOut(
        id=msg.id,
        conversation_id=msg.conversation_id,
        sender_id=msg.sender_id,
        text=msg.text,
        is_read=msg.is_read,
        created_at=msg.created_at,
        sender_name=current_user.full_name
    )

@router.websocket("/ws/chat/{user_id}")
async def websocket_chat(websocket: WebSocket, user_id: int):
    await ws_manager.connect(user_id, websocket)
    try:
        while True:
            data = await websocket.receive_json()
            # Handle incoming client ping or message
            if data.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        ws_manager.disconnect(user_id, websocket)
    except Exception:
        ws_manager.disconnect(user_id, websocket)
