from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.order import Order, OrderItem
from app.models.farmer import Farmer
from app.models.delivery import Delivery, LocationEvent
from app.schemas.delivery import (
    DeliveryOut,
    DeliveryStatusUpdate,
    DeliveryAgentAssign,
    LocationEventCreate,
    LocationEventOut
)
from app.services.auth import get_current_user, get_optional_current_user, require_roles
from app.services.audit import log_audit

router = APIRouter(prefix="/deliveries", tags=["Deliveries"])

def format_delivery_out(d: Delivery) -> DeliveryOut:
    events = [
        LocationEventOut(
            id=e.id,
            delivery_id=e.delivery_id,
            latitude=e.latitude,
            longitude=e.longitude,
            location_name=e.location_name,
            status=e.status,
            timestamp=e.timestamp
        )
        for e in d.location_events
    ]
    agent_name = d.delivery_agent.full_name if d.delivery_agent else None
    agent_phone = d.delivery_agent.phone_number if d.delivery_agent else None
    return DeliveryOut(
        id=d.id,
        order_id=d.order_id,
        delivery_agent_id=d.delivery_agent_id,
        delivery_agent_name=agent_name,
        delivery_agent_phone=agent_phone,
        transporter_id=d.delivery_agent_id,
        transporter_name=agent_name,
        transporter_phone=agent_phone,
        status=d.status,
        pickup_location=d.pickup_location,
        delivery_location=d.delivery_location,
        current_lat=d.current_lat,
        current_lng=d.current_lng,
        notes=d.notes,
        assigned_at=d.assigned_at,
        delivered_at=d.delivered_at,
        updated_at=d.updated_at,
        location_events=events
    )

@router.get("", response_model=List[DeliveryOut])
def list_deliveries(
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    if not current_user:
        # Public / guest demonstration mode: return active or recent dispatches across Ghana
        deliveries = db.query(Delivery).order_by(Delivery.updated_at.desc()).limit(20).all()
    elif current_user.role == "admin":
        deliveries = db.query(Delivery).order_by(Delivery.updated_at.desc()).all()
    elif current_user.role in ["delivery_agent", "transporter"]:
        deliveries = db.query(Delivery).filter(
            (Delivery.delivery_agent_id == current_user.id) | (Delivery.delivery_agent_id == None)
        ).order_by(Delivery.updated_at.desc()).all()
    elif current_user.role == "farmer":
        farmer = db.query(Farmer).filter(Farmer.user_id == current_user.id).first()
        if not farmer:
            deliveries = []
        else:
            deliveries = (
                db.query(Delivery)
                .join(Order, Delivery.order_id == Order.id)
                .join(OrderItem, Order.id == OrderItem.order_id)
                .filter(OrderItem.farmer_id == farmer.id)
                .distinct()
                .order_by(Delivery.updated_at.desc())
                .all()
            )
    else:
        # Buyer: gets deliveries for their own orders
        deliveries = (
            db.query(Delivery)
            .join(Order, Delivery.order_id == Order.id)
            .filter(Order.buyer_id == current_user.id)
            .order_by(Delivery.updated_at.desc())
            .all()
        )

    return [format_delivery_out(d) for d in deliveries]

@router.get("/{id}", response_model=DeliveryOut)
def get_delivery(id: int, db: Session = Depends(get_db)):
    delivery = db.query(Delivery).filter(Delivery.id == id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery record not found")
    return format_delivery_out(delivery)

@router.put("/{id}/assign", response_model=DeliveryOut)
def assign_delivery_agent(
    id: int,
    assign_in: DeliveryAgentAssign,
    request: Request,
    current_user: User = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db)
):
    delivery = db.query(Delivery).filter(Delivery.id == id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")

    agent = db.query(User).filter(User.id == assign_in.delivery_agent_id, User.role.in_(["delivery_agent", "transporter"])).first()
    if not agent:
        raise HTTPException(status_code=400, detail="Invalid transporter selected")

    delivery.delivery_agent_id = agent.id
    delivery.status = "ASSIGNED"
    db.commit()
    db.refresh(delivery)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="DELIVERY_UPDATED", user_id=current_user.id, resource=f"delivery/{id}", details=f"Assigned agent {agent.full_name} to Delivery #{id}", ip_address=client_ip)

    return format_delivery_out(delivery)

@router.put("/{id}/status", response_model=DeliveryOut)
def update_delivery_status(
    id: int,
    status_in: DeliveryStatusUpdate,
    request: Request,
    current_user: User = Depends(require_roles(["delivery_agent", "transporter", "admin"])),
    db: Session = Depends(get_db)
):
    """
    Updates delivery workflow: ASSIGNED -> ACCEPTED -> PICKED_UP -> IN_TRANSIT -> DELIVERED (PRD Section 12)
    """
    delivery = db.query(Delivery).filter(Delivery.id == id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")

    # If transporter is not yet assigned and accepts it
    if current_user.role in ["delivery_agent", "transporter"] and not delivery.delivery_agent_id:
        delivery.delivery_agent_id = current_user.id

    delivery.status = status_in.status
    if status_in.current_lat is not None and status_in.current_lng is not None:
        delivery.current_lat = status_in.current_lat
        delivery.current_lng = status_in.current_lng

    if status_in.notes:
        delivery.notes = status_in.notes

    # Add location event breadcrumb
    if status_in.current_lat is not None and status_in.current_lng is not None:
        loc_event = LocationEvent(
            delivery_id=delivery.id,
            latitude=status_in.current_lat,
            longitude=status_in.current_lng,
            location_name=status_in.location_name or delivery.status,
            status=status_in.status
        )
        db.add(loc_event)

    # Sync order status
    order = delivery.order
    if status_in.status == "PICKED_UP":
        order.order_status = "PROCESSING"
    elif status_in.status == "IN_TRANSIT":
        order.order_status = "OUT_FOR_DELIVERY"
    elif status_in.status == "DELIVERED":
        order.order_status = "DELIVERED"
        delivery.delivered_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(delivery)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="DELIVERY_UPDATED", user_id=current_user.id, resource=f"delivery/{id}", details=f"Delivery status changed to {status_in.status}", ip_address=client_ip)

    return format_delivery_out(delivery)

@router.post("/{id}/location", response_model=LocationEventOut)
def record_location_update(
    id: int,
    loc_in: LocationEventCreate,
    current_user: User = Depends(require_roles(["delivery_agent", "transporter", "admin"])),
    db: Session = Depends(get_db)
):
    """
    Records a transporter's location update (PRD Section 13 & 21)
    """
    delivery = db.query(Delivery).filter(Delivery.id == id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")

    delivery.current_lat = loc_in.latitude
    delivery.current_lng = loc_in.longitude
    
    event = LocationEvent(
        delivery_id=delivery.id,
        latitude=loc_in.latitude,
        longitude=loc_in.longitude,
        location_name=loc_in.location_name or "On route",
        status=loc_in.status
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    return event
