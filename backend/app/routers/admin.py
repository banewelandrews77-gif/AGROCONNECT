from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models.user import User
from app.models.farmer import Farmer, FarmerPaymentAccount
from app.models.product import Product
from app.models.order import Order, OrderItem
from app.models.cart import CartItem
from app.models.payment import Payment, PaymentSplit
from app.models.delivery import Delivery
from app.models.review import Review
from app.models.message import Conversation, Message
from app.models.notification import Notification
from app.models.audit import AuditLog
from app.schemas.user import UserOut, AdminUserUpdate
from app.schemas.product import ProductOut, ProductUpdate, ProductApprovalUpdate
from app.schemas.audit import AuditLogOut
from app.routers.products import format_product_out
from app.services.auth import require_roles
from app.services.audit import log_audit
from app.services.crypto import encrypt_value

router = APIRouter(prefix="/admin", tags=["Administration"])

@router.get("/metrics")
def get_admin_metrics(
    current_user: User = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db)
):
    """
    Returns administrative reports and operational metrics (PRD Section 18).
    """
    total_users = db.query(User).count()
    total_farmers = db.query(User).filter(User.role == "farmer").count()
    total_buyers = db.query(User).filter(User.role == "buyer").count()
    total_transporters = db.query(User).filter(User.role.in_(["delivery_agent", "transporter"])).count()
    total_products = db.query(Product).count()
    pending_approvals = db.query(Product).filter(Product.approval_status == "PENDING").count()
    approved_products = db.query(Product).filter(Product.approval_status == "APPROVED").count()
    total_orders = db.query(Order).count()
    
    completed_orders = db.query(Order).filter(Order.order_status == "DELIVERED").count()
    pending_orders = db.query(Order).filter(Order.order_status.in_(["PENDING", "CONFIRMED", "PROCESSING"])).count()
    successful_payments = db.query(Payment).filter(Payment.status == "SUCCESSFUL").count()
    active_deliveries = db.query(Delivery).filter(Delivery.status.in_(["ASSIGNED", "ACCEPTED", "PICKED_UP", "IN_TRANSIT"])).count()

    total_gross_pesewas = db.query(func.sum(Payment.amount_pesewas)).filter(Payment.status == "SUCCESSFUL").scalar() or 0
    total_commission_pesewas = db.query(func.sum(PaymentSplit.platform_fee_pesewas)).filter(PaymentSplit.settlement_status == "SETTLED").scalar() or 0

    return {
        "total_users": total_users,
        "total_farmers": total_farmers,
        "total_buyers": total_buyers,
        "total_transporters": total_transporters,
        "total_delivery_agents": total_transporters,
        "total_products": total_products,
        "pending_approvals": pending_approvals,
        "approved_products": approved_products,
        "total_orders": total_orders,
        "completed_orders": completed_orders,
        "pending_orders": pending_orders,
        "successful_payments": successful_payments,
        "active_deliveries": active_deliveries,
        "total_gross_volume_ghs": round(total_gross_pesewas / 100.0, 2),
        "total_platform_commission_ghs": round(total_commission_pesewas / 100.0, 2)
    }

@router.get("/users", response_model=List[UserOut])
def list_all_users(
    role: Optional[str] = None,
    current_user: User = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db)
):
    query = db.query(User)
    if role:
        if role in ["transporter", "delivery_agent"]:
            query = query.filter(User.role.in_(["transporter", "delivery_agent"]))
        else:
            query = query.filter(User.role == role)
    users = query.order_by(User.created_at.desc()).all()
    return users

@router.put("/users/{id}", response_model=UserOut)
def update_user_details(
    id: int,
    user_in: AdminUserUpdate,
    request: Request,
    current_user: User = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db)
):
    target_user = db.query(User).filter(User.id == id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    update_data = user_in.model_dump(exclude_unset=True)

    if "email" in update_data and update_data["email"]:
        normalized_email = update_data["email"].strip().lower()
        existing = db.query(User).filter(func.lower(User.email) == normalized_email, User.id != id).first()
        if existing:
            raise HTTPException(status_code=400, detail="Email is already in use by another account")
        target_user.email = normalized_email

    if "full_name" in update_data and update_data["full_name"] is not None:
        target_user.full_name = update_data["full_name"].strip()

    if "role" in update_data and update_data["role"]:
        allowed_roles = {"buyer", "farmer", "transporter", "delivery_agent", "admin"}
        if update_data["role"] not in allowed_roles:
            raise HTTPException(status_code=400, detail="Invalid role specified")
        if target_user.id == current_user.id and update_data["role"] != "admin":
            raise HTTPException(status_code=400, detail="You cannot remove your own admin privileges")
        target_user.role = update_data["role"]

    if "phone_number" in update_data:
        phone = (update_data["phone_number"] or "").strip()
        target_user.phone_number = encrypt_value(phone) if phone else None

    if "location" in update_data:
        loc = (update_data["location"] or "").strip()
        target_user.location = encrypt_value(loc) if loc else None

    if "national_id" in update_data:
        nid = (update_data["national_id"] or "").strip()
        target_user.national_id = encrypt_value(nid) if nid else None

    if "is_active" in update_data and update_data["is_active"] is not None:
        if target_user.id == current_user.id and not update_data["is_active"]:
            raise HTTPException(status_code=400, detail="You cannot deactivate your own admin account")
        target_user.is_active = update_data["is_active"]

    if "is_verified" in update_data and update_data["is_verified"] is not None:
        target_user.is_verified = update_data["is_verified"]

    # Sync farmer profile if role is farmer
    farmer = db.query(Farmer).filter(Farmer.user_id == target_user.id).first()
    if farmer:
        if "location" in update_data and update_data["location"]:
            farmer.location = update_data["location"].strip()
        if "phone_number" in update_data and update_data["phone_number"]:
            farmer.phone = update_data["phone_number"].strip()
    elif target_user.role == "farmer":
        db.add(Farmer(
            user_id=target_user.id,
            farm_name=f"{target_user.full_name}'s Farm",
            phone=update_data.get("phone_number") or target_user.plain_phone_number,
            location=update_data.get("location") or target_user.plain_location or "Takoradi"
        ))

    db.commit()
    db.refresh(target_user)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="ADMIN_USER_UPDATED", user_id=current_user.id, resource=f"user/{id}", details=f"Admin updated user {target_user.email}", ip_address=client_ip)

    return target_user

@router.delete("/users/{id}")
def delete_user(
    id: int,
    request: Request,
    current_user: User = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db)
):
    target_user = db.query(User).filter(User.id == id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    if target_user.id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot remove your own currently logged-in admin account")

    target_email = target_user.email

    # Clean up dependent records safely
    db.query(CartItem).filter(CartItem.user_id == id).delete()
    db.query(Notification).filter(Notification.user_id == id).delete()
    db.query(Review).filter(Review.buyer_id == id).delete()
    db.query(Message).filter(Message.sender_id == id).delete()
    db.query(AuditLog).filter(AuditLog.user_id == id).update({"user_id": None})
    db.query(Delivery).filter(Delivery.delivery_agent_id == id).update({"delivery_agent_id": None})

    buyer_convs = db.query(Conversation).filter(Conversation.buyer_id == id).all()
    for conv in buyer_convs:
        db.delete(conv)

    buyer_orders = db.query(Order).filter(Order.buyer_id == id).all()
    for order in buyer_orders:
        if order.payment:
            db.delete(order.payment)
        if order.delivery:
            db.delete(order.delivery)
        db.delete(order)

    farmer = db.query(Farmer).filter(Farmer.user_id == id).first()
    if farmer:
        farmer_convs = db.query(Conversation).filter(Conversation.farmer_id == farmer.id).all()
        for conv in farmer_convs:
            db.delete(conv)
        db.query(PaymentSplit).filter(PaymentSplit.farmer_id == farmer.id).delete()
        db.query(OrderItem).filter(OrderItem.farmer_id == farmer.id).delete()
        farmer_products = db.query(Product).filter(Product.farmer_id == farmer.id).all()
        for prod in farmer_products:
            db.query(CartItem).filter(CartItem.product_id == prod.id).delete()
            db.delete(prod)
        if farmer.payment_account:
            db.delete(farmer.payment_account)
        db.delete(farmer)

    db.delete(target_user)
    db.commit()

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="ADMIN_USER_DELETED", user_id=current_user.id, resource=f"user/{id}", details=f"Removed user account: {target_email}", ip_address=client_ip)

    return {"message": f"User {target_email} removed successfully"}

@router.get("/products", response_model=List[ProductOut])
def list_admin_products(
    approval_status: Optional[str] = None,
    current_user: User = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db)
):
    query = db.query(Product)
    if approval_status and approval_status != "all":
        query = query.filter(Product.approval_status == approval_status)
    products = query.order_by(Product.created_at.desc()).all()
    return [format_product_out(p, db) for p in products]

@router.put("/products/{id}/approval", response_model=ProductOut)
def update_product_approval(
    id: int,
    approval_in: ProductApprovalUpdate,
    request: Request,
    current_user: User = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db)
):
    if approval_in.approval_status not in ["APPROVED", "REJECTED", "PENDING"]:
        raise HTTPException(status_code=400, detail="Invalid approval_status. Must be APPROVED, REJECTED, or PENDING.")

    product = db.query(Product).filter(Product.id == id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    product.approval_status = approval_in.approval_status

    # Notify farmer about approval decision
    if product.farmer and product.farmer.user_id:
        status_word = "approved and is now live" if approval_in.approval_status == "APPROVED" else (
            "rejected" if approval_in.approval_status == "REJECTED" else "moved back to pending review"
        )
        note_text = f" Note: {approval_in.notes}" if approval_in.notes else ""
        db.add(Notification(
            user_id=product.farmer.user_id,
            title=f"Listing {approval_in.approval_status.title()}: {product.name}",
            message=f"Your produce listing '{product.name}' has been {status_word} by AGROCONNECT Admin.{note_text}",
            link="/farmer"
        ))

    db.commit()
    db.refresh(product)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(
        db,
        action=f"PRODUCT_{approval_in.approval_status}",
        user_id=current_user.id,
        resource=f"product/{id}",
        details=f"Admin set approval_status={approval_in.approval_status} for '{product.name}'",
        ip_address=client_ip
    )

    return format_product_out(product, db)

@router.put("/products/{id}", response_model=ProductOut)
def admin_update_product(
    id: int,
    prod_in: ProductUpdate,
    request: Request,
    current_user: User = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db)
):
    product = db.query(Product).filter(Product.id == id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    update_data = prod_in.model_dump(exclude_unset=True)
    if "approval_status" in update_data and update_data["approval_status"] not in ["PENDING", "APPROVED", "REJECTED"]:
        raise HTTPException(status_code=400, detail="Invalid approval_status")

    for key, val in update_data.items():
        setattr(product, key, val)

    db.commit()
    db.refresh(product)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="ADMIN_PRODUCT_UPDATED", user_id=current_user.id, resource=f"product/{id}", details=f"Admin updated product '{product.name}'", ip_address=client_ip)

    return format_product_out(product, db)

@router.delete("/products/{id}")
def admin_delete_product(
    id: int,
    request: Request,
    current_user: User = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db)
):
    product = db.query(Product).filter(Product.id == id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    product_name = product.name
    db.query(CartItem).filter(CartItem.product_id == id).delete()
    db.delete(product)
    db.commit()

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="ADMIN_PRODUCT_DELETED", user_id=current_user.id, resource=f"product/{id}", details=f"Admin deleted product '{product_name}'", ip_address=client_ip)

    return {"message": f"Product '{product_name}' deleted successfully"}

@router.put("/users/{id}/status")
def toggle_user_status(
    id: int,
    is_active: bool,
    request: Request,
    current_user: User = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db)
):
    target_user = db.query(User).filter(User.id == id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    target_user.is_active = is_active
    db.commit()

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="ADMIN_ACTION", user_id=current_user.id, resource=f"user/{id}", details=f"Set active={is_active} for {target_user.email}", ip_address=client_ip)

    return {"message": f"User account {'activated' if is_active else 'deactivated'} successfully"}

@router.put("/users/{id}/role")
def change_user_role(
    id: int,
    role: str,
    request: Request,
    current_user: User = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db)
):
    target_user = db.query(User).filter(User.id == id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    old_role = target_user.role
    target_user.role = role
    db.commit()

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="USER_ROLE_CHANGED", user_id=current_user.id, resource=f"user/{id}", details=f"Role changed from {old_role} to {role} for {target_user.email}", ip_address=client_ip)

    return {"message": f"Role updated to {role}"}

@router.get("/audit-logs", response_model=List[AuditLogOut])
def get_audit_logs(
    action: Optional[str] = None,
    limit: int = 50,
    current_user: User = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db)
):
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action == action)
    logs = query.order_by(AuditLog.timestamp.desc()).limit(limit).all()

    out = []
    for log in logs:
        out.append(AuditLogOut(
            id=log.id,
            user_id=log.user_id,
            user_email=log.user.email if log.user else "Anonymous/System",
            action=log.action,
            resource=log.resource,
            ip_address=log.ip_address,
            details=log.details,
            status=log.status,
            timestamp=log.timestamp
        ))
    return out
