from typing import List, Optional
import json
from fastapi import APIRouter, Depends, HTTPException, status, Request, Header
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.order import Order
from app.models.payment import Payment, PaymentSplit, PaymentWebhookEvent
from app.schemas.payment import (
    PaymentInitializeRequest,
    PaymentInitializeResponse,
    PaymentVerifyResponse,
    PaymentSplitOut
)
from app.services.auth import get_current_user, require_roles
from app.services.paystack import paystack_service
from app.services.email_service import get_effective_paystack_config
from app.services.audit import log_audit

router = APIRouter(prefix="/payments", tags=["Payments"])

@router.get("/config")
def get_public_paystack_config(db: Session = Depends(get_db)):
    """Returns non-secret Paystack checkout configuration for the frontend."""
    cfg = get_effective_paystack_config(db)
    return {
        "public_key": cfg["public_key"],
        "mode": cfg["mode"],
        "configured": bool(cfg["secret_key"] and not cfg["secret_key"].startswith("sk_test_placeholder")),
        "commission_percent": cfg["commission_percent"],
        "currency": "GHS",
    }

@router.post("/initialize", response_model=PaymentInitializeResponse)
async def initialize_payment(
    req: PaymentInitializeRequest,
    request: Request,
    current_user: User = Depends(require_roles(["buyer", "admin"])),
    db: Session = Depends(get_db)
):
    """
    Initializes a Paystack payment session with single or multi-farmer dynamic splits (PRD Section 11.3)
    """
    order = db.query(Order).filter(Order.id == req.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if order.buyer_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Unauthorized")

    # If existing successful payment
    if order.payment_status == "SUCCESSFUL":
        raise HTTPException(status_code=400, detail="Order has already been paid for")

    # Call Paystack initialization
    try:
        init_data = await paystack_service.initialize_payment(
            db=db,
            order=order,
            callback_url=req.callback_url
        )
    except ValueError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="PAYMENT_INITIALIZED", user_id=current_user.id, resource=f"payment/{init_data['reference']}", details=f"Paystack transaction initialized for Order #{order.order_number}", ip_address=client_ip)

    return init_data

@router.get("/{reference}")
def get_payment_by_reference(
    reference: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    payment = db.query(Payment).filter(Payment.reference == reference).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment transaction not found")

    if payment.order.buyer_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Unauthorized")

    return {
        "id": payment.id,
        "order_id": payment.order_id,
        "reference": payment.reference,
        "amount_pesewas": payment.amount_pesewas,
        "amount_ghs": payment.amount_ghs,
        "status": payment.status,
        "paid_at": payment.paid_at,
        "created_at": payment.created_at
    }

@router.post("/verify", response_model=PaymentVerifyResponse)
async def verify_payment(
    reference: str,
    request: Request,
    current_user: User = Depends(require_roles(["buyer", "admin"])),
    db: Session = Depends(get_db)
):
    """
    Verifies payment server-side, confirms order, and settles farmer splits (PRD Section 11.5)
    """
    payment = db.query(Payment).filter(Payment.reference == reference).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment record not found")
    if current_user.role != "admin" and payment.order and payment.order.buyer_id != current_user.id:
        raise HTTPException(status_code=403, detail="You are not authorized to verify this payment")

    result = await paystack_service.verify_transaction(db=db, reference=reference)
    if result.get("status") != "SUCCESSFUL":
        raise HTTPException(status_code=400, detail=result.get("message", "Payment verification unsuccessful"))

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="PAYMENT_UPDATED", user_id=current_user.id, resource=f"payment/{reference}", details=f"Payment verified for Order #{result.get('order_id')}", ip_address=client_ip)

    return result

@router.post("/webhook")
async def paystack_webhook(
    request: Request,
    db: Session = Depends(get_db),
    x_paystack_signature: Optional[str] = Header(None)
):
    """
    Idempotent Paystack webhook handler enforcing HMAC SHA512 signature verification (PRD Section 11.5)
    """
    raw_body = await request.body()

    # Strictly reject forged or unsigned webhooks before parsing or modifying order state
    is_valid_signature = paystack_service.verify_webhook_signature(raw_body, x_paystack_signature or "", db=db)
    if not is_valid_signature:
        client_ip = request.client.host if request.client else "unknown"
        log_audit(
            db,
            action="WEBHOOK_SIGNATURE_FAILED",
            resource="payments/webhook",
            ip_address=client_ip,
            details="Rejected Paystack webhook with missing or invalid HMAC-SHA512 signature",
            status="FAILED",
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid webhook signature",
        )

    try:
        payload = json.loads(raw_body.decode('utf-8'))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON payload")

    event_id = payload.get("id") or payload.get("event")
    event_type = payload.get("event", "charge.success")
    data = payload.get("data", {})
    reference = data.get("reference", "")

    # Idempotency check: prevent duplicate financial effects
    existing_event = db.query(PaymentWebhookEvent).filter(PaymentWebhookEvent.event_id == str(event_id)).first()
    if existing_event:
        return {"status": "already_processed"}

    webhook_log = PaymentWebhookEvent(
        event_id=str(event_id) if event_id else None,
        event_type=event_type,
        reference=reference,
        payload=json.dumps(payload),
        signature_verified=is_valid_signature,
        status="PROCESSED"
    )
    db.add(webhook_log)
    db.commit()

    if event_type == "charge.success" and reference:
        await paystack_service.verify_transaction(db=db, reference=reference)

    return {"status": "success"}

@router.get("/{id}/splits", response_model=List[PaymentSplitOut])
def get_payment_splits(
    id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    payment = db.query(Payment).filter(Payment.id == id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")

    if current_user.role != "admin" and payment.order.buyer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized")

    splits = db.query(PaymentSplit).filter(PaymentSplit.payment_id == id).all()
    out = []
    for s in splits:
        out.append(PaymentSplitOut(
            farmer_id=s.farmer_id,
            subaccount_code=s.subaccount_code,
            farmer_share_pesewas=s.farmer_share_pesewas,
            farmer_share_ghs=s.farmer_share_pesewas / 100.0,
            platform_fee_pesewas=s.platform_fee_pesewas,
            platform_fee_ghs=s.platform_fee_pesewas / 100.0,
            settlement_status=s.settlement_status
        ))
    return out
