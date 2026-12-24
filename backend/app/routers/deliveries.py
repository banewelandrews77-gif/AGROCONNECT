from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.order import Order, OrderItem
from app.models.farmer import Farmer
from app.models.delivery import Delivery, DeliveryResponse, LocationEvent
from app.schemas.delivery import (
    DeliveryOut,
    DeliveryFarmerContact,
    DeliveryRespondRequest,
    DeliveryStatusUpdate,
    DeliveryAgentAssign,
    LocationEventCreate,
    LocationEventOut
)
from app.services.auth import get_current_user, get_optional_current_user, require_roles
from app.services.audit import log_audit
from app.services.crypto import decrypt_value
from app.services.delivery_contacts import (
    extract_delivery_contacts,
    notify_delivery_decision_outcome,
    notify_transporters_for_delivery,
    resolve_delivery_location,
)

router = APIRouter(prefix="/deliveries", tags=["Deliveries"])

def _can_view_delivery_contacts(current_user: Optional[User], d: Delivery) -> bool:
    if not current_user:
        return False
    if current_user.role in ["admin", "delivery_agent", "transporter"]:
        return True
    if current_user.role == "buyer" and d.order and d.order.buyer_id == current_user.id:
        return True
    if current_user.role == "farmer" and d.order:
        return any(
            item.farmer and item.farmer.user_id == current_user.id
            for item in (d.order.items or [])
        )
    return False


def format_delivery_out(
    d: Delivery,
    include_contacts: bool = False,
    current_user: Optional[User] = None,
) -> DeliveryOut:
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
    agent_phone = (
        decrypt_value(d.delivery_agent.phone_number)
        if (include_contacts and d.delivery_agent and d.delivery_agent.phone_number)
        else None
    )
    contacts = extract_delivery_contacts(d.order)
    resolved_dest = resolve_delivery_location(d)
    if not include_contacts:
        resolved_dest = (
            d.order.delivery_city if d.order and d.order.delivery_city else None
        ) or ("Protected Address" if "enc:" in (d.delivery_location or "") else resolved_dest)

    farmer_contacts = (
        [DeliveryFarmerContact(**fc) for fc in contacts["farmer_contacts"]]
        if include_contacts
        else []
    )
    pickup_loc = (
        contacts["farmer_location"]
        if (d.pickup_location or "").strip() in ("", "AgroConnect Hub") and contacts.get("farmer_location")
        else d.pickup_location
    )

    responses = list(d.responses or [])
    declined_count = sum(1 for r in responses if r.decision == "DECLINED")
    my_response = None
    if current_user is not None:
        mine = next((r for r in responses if r.transporter_id == current_user.id), None)
        my_response = mine.decision if mine else None

    return DeliveryOut(
        id=d.id,
        order_id=d.order_id,
        order_number=contacts["order_number"],
        delivery_agent_id=d.delivery_agent_id,
        delivery_agent_name=agent_name,
        delivery_agent_phone=agent_phone,
        transporter_id=d.delivery_agent_id,
        transporter_name=agent_name,
        transporter_phone=agent_phone,
        status=d.status,
        pickup_location=pickup_loc,
        delivery_location=resolved_dest,
        current_lat=d.current_lat,
        current_lng=d.current_lng,
        notes=d.notes,
        assigned_at=d.assigned_at,
        delivered_at=d.delivered_at,
        updated_at=d.updated_at,
        buyer_name=contacts["buyer_name"] if include_contacts else None,
        buyer_phone=contacts["buyer_phone"] if include_contacts else None,
        buyer_email=contacts["buyer_email"] if include_contacts else None,
        farmer_name=contacts["farmer_name"] if include_contacts else None,
        farmer_phone=contacts["farmer_phone"] if include_contacts else None,
        farmer_location=contacts["farmer_location"] if include_contacts else None,
        farmer_contacts=farmer_contacts,
        my_response=my_response,
        declined_count=declined_count,
        location_events=events
    )


def _apply_transporter_decision(
    db: Session,
    delivery: Delivery,
    current_user: User,
    decision: str,
    reason: Optional[str] = None,
) -> str:
    norm_decision = decision.strip().upper()
    if norm_decision in ("ACCEPT", "ACCEPTED"):
        norm_decision = "ACCEPT"
    elif norm_decision in ("DECLINE", "DECLINED"):
        norm_decision = "DECLINE"
    else:
        raise HTTPException(status_code=400, detail="Decision must be ACCEPT or DECLINE")

    existing_resp = (
        db.query(DeliveryResponse)
        .filter(
            DeliveryResponse.delivery_id == delivery.id,
            DeliveryResponse.transporter_id == current_user.id,
        )
        .first()
    )

    if norm_decision == "ACCEPT":
        if (
            delivery.delivery_agent_id is not None
            and delivery.delivery_agent_id != current_user.id
            and current_user.role != "admin"
            and delivery.status != "DECLINED"
        ):
            raise HTTPException(
                status_code=409,
                detail="This delivery has already been accepted by another transporter.",
            )
        if current_user.role in ["delivery_agent", "transporter"]:
            delivery.delivery_agent_id = current_user.id
        delivery.status = "ACCEPTED"
        if existing_resp:
            existing_resp.decision = "ACCEPTED"
            existing_resp.reason = reason
        else:
            db.add(
                DeliveryResponse(
                    delivery_id=delivery.id,
                    transporter_id=current_user.id,
                    decision="ACCEPTED",
                    reason=reason,
                )
            )
    else:
        if delivery.status in ("PICKED_UP", "IN_TRANSIT", "DELIVERED"):
            raise HTTPException(
                status_code=400,
                detail="Cannot decline a delivery that is already picked up or delivered.",
            )
        if (
            delivery.delivery_agent_id is not None
            and delivery.delivery_agent_id != current_user.id
            and current_user.role != "admin"
        ):
            raise HTTPException(
                status_code=403,
                detail="Only the assigned transporter or admin can decline this dispatch.",
            )
        if existing_resp:
            existing_resp.decision = "DECLINED"
            existing_resp.reason = reason
        else:
            db.add(
                DeliveryResponse(
                    delivery_id=delivery.id,
                    transporter_id=current_user.id,
                    decision="DECLINED",
                    reason=reason,
                )
            )
        if delivery.delivery_agent_id == current_user.id:
            delivery.delivery_agent_id = None

        db.flush()
        declined_ids = {
            row[0]
            for row in db.query(DeliveryResponse.transporter_id)
            .filter(
                DeliveryResponse.delivery_id == delivery.id,
                DeliveryResponse.decision == "DECLINED",
            )
            .all()
        }
        remaining_agents = (
            db.query(User)
            .filter(
                User.role.in_(["delivery_agent", "transporter"]),
                User.is_active == True,
                ~User.id.in_(declined_ids) if declined_ids else True,
            )
            .count()
        )
        delivery.status = "ASSIGNED" if remaining_agents > 0 else "DECLINED"
        if reason and reason.strip():
            delivery.notes = f"Declined by {current_user.full_name}: {reason.strip()}"

    return norm_decision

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

    return [
        format_delivery_out(
            d,
            include_contacts=_can_view_delivery_contacts(current_user, d),
            current_user=current_user,
        )
        for d in deliveries
    ]

@router.get("/{id}", response_model=DeliveryOut)
def get_delivery(
    id: int,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    delivery = db.query(Delivery).filter(Delivery.id == id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery record not found")
    return format_delivery_out(
        delivery,
        include_contacts=_can_view_delivery_contacts(current_user, delivery),
        current_user=current_user,
    )

@router.put("/{id}/assign", response_model=DeliveryOut)
async def assign_delivery_agent(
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

    # Reset any previous response by this agent so they can accept/decline fresh assignment
    (
        db.query(DeliveryResponse)
        .filter(DeliveryResponse.delivery_id == delivery.id, DeliveryResponse.transporter_id == agent.id)
        .delete(synchronize_session=False)
    )

    delivery.delivery_agent_id = agent.id
    delivery.status = "ASSIGNED"
    db.commit()
    db.refresh(delivery)

    try:
        await notify_transporters_for_delivery(
            db=db,
            delivery=delivery,
            assigned_agent=agent,
            event_kind="ASSIGNED",
        )
    except Exception:
        pass

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="DELIVERY_UPDATED", user_id=current_user.id, resource=f"delivery/{id}", details=f"Assigned agent {agent.full_name} to Delivery #{id}", ip_address=client_ip)

    return format_delivery_out(delivery, include_contacts=True, current_user=current_user)

@router.post("/{id}/respond", response_model=DeliveryOut)
async def respond_to_delivery_offer(
    id: int,
    resp_in: DeliveryRespondRequest,
    request: Request,
    current_user: User = Depends(require_roles(["delivery_agent", "transporter", "admin"])),
    db: Session = Depends(get_db),
):
    """
    Allows an invited or assigned transporter to explicitly ACCEPT or DECLINE a paid order's delivery offer.
    """
    delivery = db.query(Delivery).filter(Delivery.id == id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")

    decision = _apply_transporter_decision(
        db=db,
        delivery=delivery,
        current_user=current_user,
        decision=resp_in.decision,
        reason=resp_in.reason,
    )
    db.commit()
    db.refresh(delivery)

    try:
        await notify_delivery_decision_outcome(
            db=db,
            delivery=delivery,
            transporter=current_user,
            decision=decision,
            reason=resp_in.reason,
        )
    except Exception:
        pass

    client_ip = request.client.host if request.client else "unknown"
    log_audit(
        db,
        action="DELIVERY_RESPONDED",
        user_id=current_user.id,
        resource=f"delivery/{id}",
        details=f"Transporter {current_user.full_name} chose {decision} for Delivery #{id}",
        ip_address=client_ip,
    )

    return format_delivery_out(
        delivery,
        include_contacts=_can_view_delivery_contacts(current_user, delivery),
        current_user=current_user,
    )

@router.put("/{id}/status", response_model=DeliveryOut)
async def update_delivery_status(
    id: int,
    status_in: DeliveryStatusUpdate,
    request: Request,
    current_user: User = Depends(require_roles(["delivery_agent", "transporter", "admin"])),
    db: Session = Depends(get_db)
):
    """
    Updates delivery workflow: ASSIGNED -> ACCEPTED -> PICKED_UP -> IN_TRANSIT -> DELIVERED (or DECLINED)
    """
    delivery = db.query(Delivery).filter(Delivery.id == id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")

    norm_status = status_in.status.strip().upper()
    decision_taken: Optional[str] = None
    if norm_status in ("ACCEPTED", "ACCEPT"):
        decision_taken = _apply_transporter_decision(
            db=db,
            delivery=delivery,
            current_user=current_user,
            decision="ACCEPT",
            reason=status_in.notes,
        )
    elif norm_status in ("DECLINED", "DECLINE"):
        decision_taken = _apply_transporter_decision(
            db=db,
            delivery=delivery,
            current_user=current_user,
            decision="DECLINE",
            reason=status_in.notes,
        )
    else:
        if (
            current_user.role in ["delivery_agent", "transporter"]
            and delivery.delivery_agent_id is not None
            and delivery.delivery_agent_id != current_user.id
        ):
            raise HTTPException(
                status_code=403,
                detail="Only the assigned transporter or admin can update this delivery.",
            )
        if current_user.role in ["delivery_agent", "transporter"] and not delivery.delivery_agent_id:
            delivery.delivery_agent_id = current_user.id
        delivery.status = norm_status

    if status_in.current_lat is not None and status_in.current_lng is not None:
        delivery.current_lat = status_in.current_lat
        delivery.current_lng = status_in.current_lng

    if status_in.notes and decision_taken != "DECLINE":
        delivery.notes = status_in.notes

    # Add location event breadcrumb
    if status_in.current_lat is not None and status_in.current_lng is not None:
        loc_event = LocationEvent(
            delivery_id=delivery.id,
            latitude=status_in.current_lat,
            longitude=status_in.current_lng,
            location_name=status_in.location_name or delivery.status,
            status=delivery.status
        )
        db.add(loc_event)

    # Sync order status
    order = delivery.order
    if order:
        if delivery.status == "PICKED_UP":
            order.order_status = "PROCESSING"
        elif delivery.status == "IN_TRANSIT":
            order.order_status = "OUT_FOR_DELIVERY"
        elif delivery.status == "DELIVERED":
            order.order_status = "DELIVERED"
            delivery.delivered_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(delivery)

    if decision_taken is not None:
        try:
            await notify_delivery_decision_outcome(
                db=db,
                delivery=delivery,
                transporter=current_user,
                decision=decision_taken,
                reason=status_in.notes,
            )
        except Exception:
            pass

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="DELIVERY_UPDATED", user_id=current_user.id, resource=f"delivery/{id}", details=f"Delivery status changed to {delivery.status}", ip_address=client_ip)

    return format_delivery_out(
        delivery,
        include_contacts=_can_view_delivery_contacts(current_user, delivery),
        current_user=current_user,
    )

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

    if (
        current_user.role in ["delivery_agent", "transporter"]
        and delivery.delivery_agent_id is not None
        and delivery.delivery_agent_id != current_user.id
    ):
        raise HTTPException(
            status_code=403,
            detail="Only the assigned transporter or admin can post GPS updates for this delivery.",
        )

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
