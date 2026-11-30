from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models.user import User
from app.models.farmer import Farmer
from app.models.product import Product
from app.models.order import Order
from app.models.payment import Payment, PaymentSplit
from app.models.delivery import Delivery
from app.models.audit import AuditLog
from app.schemas.user import UserOut
from app.schemas.audit import AuditLogOut
from app.services.auth import require_roles
from app.services.audit import log_audit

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
        "total_orders": total_orders,
        "completed_orders": completed_orders,
        "pending_orders": pending_orders,
        "successful_payments": successful_payments,
        "active_deliveries": active_deliveries,
        "total_gross_volume_ghs": round(total_gross_pesewas / 100.0, 2),
        "total_platform_commission_ghs": round(total_commission_pesewas / 100.0, 2)
    }

@router.get("/users")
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
