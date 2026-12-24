import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.farmer import Farmer
from app.models.cart import CartItem
from app.models.product import Product
from app.models.order import Order, OrderItem
from app.models.delivery import Delivery
from app.schemas.order import OrderCreate, OrderOut, OrderItemOut, OrderStatusUpdate
from app.services.auth import get_current_user, require_roles
from app.services.audit import log_audit
from app.services.crypto import encrypt_value, decrypt_value

router = APIRouter(prefix="/orders", tags=["Orders"])

def format_order_out(order: Order) -> OrderOut:
    items_out = []
    for item in order.items:
        items_out.append(OrderItemOut(
            id=item.id,
            product_id=item.product_id,
            farmer_id=item.farmer_id,
            quantity=item.quantity,
            unit_price_pesewas=item.unit_price_pesewas,
            subtotal_pesewas=item.subtotal_pesewas,
            unit_price_ghs=item.unit_price_pesewas / 100.0,
            subtotal_ghs=item.subtotal_pesewas / 100.0,
            product_name=item.product.name if item.product else "Agricultural Produce"
        ))

    return OrderOut(
        id=order.id,
        order_number=order.order_number,
        buyer_id=order.buyer_id,
        total_amount_pesewas=order.total_amount_pesewas,
        total_amount_ghs=order.total_amount_pesewas / 100.0,
        payment_status=order.payment_status,
        order_status=order.order_status,
        delivery_address=decrypt_value(order.delivery_address) or "",
        delivery_city=order.delivery_city,
        contact_phone=decrypt_value(order.contact_phone) or "",
        notes=order.notes,
        created_at=order.created_at,
        updated_at=order.updated_at,
        items=items_out
    )

@router.post("", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def create_order_from_cart(
    order_in: OrderCreate,
    request: Request,
    current_user: User = Depends(require_roles(["buyer", "admin"])),
    db: Session = Depends(get_db)
):
    cart_items = db.query(CartItem).filter(CartItem.user_id == current_user.id).all()
    if not cart_items:
        raise HTTPException(status_code=400, detail="Cannot create order with an empty shopping cart")

    # Validate stock availability for all items before placing order
    total_amount_pesewas = 0
    order_items_to_create = []

    for ci in cart_items:
        product = ci.product
        if not product or product.availability_status != "available" or product.quantity < ci.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Product '{product.name if product else 'Item'}' is unavailable or lacks sufficient stock"
            )
        subtotal = int(product.price_pesewas * ci.quantity)
        total_amount_pesewas += subtotal
        order_items_to_create.append({
            "product": product,
            "quantity": ci.quantity,
            "unit_price_pesewas": product.price_pesewas,
            "subtotal_pesewas": subtotal,
            "farmer_id": product.farmer_id
        })

    # Create Order with encrypted address & phone number
    order_number = f"AGC-{uuid.uuid4().hex[:8].upper()}"
    new_order = Order(
        order_number=order_number,
        buyer_id=current_user.id,
        total_amount_pesewas=total_amount_pesewas,
        payment_status="PENDING",
        order_status="PENDING",
        delivery_address=encrypt_value(order_in.delivery_address.strip()),
        delivery_city=order_in.delivery_city.strip(),
        contact_phone=encrypt_value(order_in.contact_phone.strip()),
        notes=order_in.notes
    )
    db.add(new_order)
    db.flush()

    # Create Order Items and deduct inventory
    for item_data in order_items_to_create:
        order_item = OrderItem(
            order_id=new_order.id,
            product_id=item_data["product"].id,
            farmer_id=item_data["farmer_id"],
            quantity=item_data["quantity"],
            unit_price_pesewas=item_data["unit_price_pesewas"],
            subtotal_pesewas=item_data["subtotal_pesewas"]
        )
        db.add(order_item)

        # Update product inventory
        item_data["product"].quantity -= item_data["quantity"]
        if item_data["product"].quantity <= 0:
            item_data["product"].availability_status = "out_of_stock"

    # Clear buyer's cart
    db.query(CartItem).filter(CartItem.user_id == current_user.id).delete()

    db.commit()
    db.refresh(new_order)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="ORDER_CREATED", user_id=current_user.id, resource=f"order/{new_order.id}", details=f"Order #{new_order.order_number} placed for GHS {new_order.total_amount_ghs}", ip_address=client_ip)

    return format_order_out(new_order)

@router.get("", response_model=List[OrderOut])
def list_orders(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role == "admin":
        orders = db.query(Order).order_by(Order.created_at.desc()).all()
    elif current_user.role == "farmer":
        farmer = db.query(Farmer).filter(Farmer.user_id == current_user.id).first()
        if not farmer:
            return []
        # Get orders that contain products from this farmer
        orders = db.query(Order).join(OrderItem).filter(OrderItem.farmer_id == farmer.id).distinct().order_by(Order.created_at.desc()).all()
    elif current_user.role in ["delivery_agent", "transporter"]:
        # Transporter sees orders assigned for delivery
        orders = db.query(Order).join(Delivery).filter(Delivery.delivery_agent_id == current_user.id).order_by(Order.created_at.desc()).all()
    else:
        # Buyer: sees own orders
        orders = db.query(Order).filter(Order.buyer_id == current_user.id).order_by(Order.created_at.desc()).all()

    return [format_order_out(o) for o in orders]

def _user_can_access_order(user: User, order: Order) -> bool:
    if user.role == "admin":
        return True
    if order.buyer_id == user.id:
        return True
    if user.role == "farmer":
        return any(
            item.farmer and item.farmer.user_id == user.id
            for item in (order.items or [])
        )
    if user.role in ["delivery_agent", "transporter"]:
        return bool(order.delivery and order.delivery.delivery_agent_id == user.id)
    return False


@router.get("/{id}", response_model=OrderOut)
def get_order(id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.id == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if not _user_can_access_order(current_user, order):
        raise HTTPException(status_code=403, detail="Unauthorized")

    return format_order_out(order)

@router.put("/{id}/status", response_model=OrderOut)
def update_order_status(
    id: int,
    status_in: OrderStatusUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    order = db.query(Order).filter(Order.id == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    # Strict role + ownership authorization (prevents IDOR tampering)
    if current_user.role not in ["farmer", "delivery_agent", "transporter", "admin"]:
        raise HTTPException(status_code=403, detail="Unauthorized to change order status")
    if current_user.role != "admin" and not _user_can_access_order(current_user, order):
        raise HTTPException(status_code=403, detail="You are not authorized to update this order")

    allowed_statuses = {"PENDING", "CONFIRMED", "PROCESSING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"}
    next_status = status_in.order_status.strip().upper()
    if next_status not in allowed_statuses:
        raise HTTPException(status_code=400, detail="Invalid order status")

    old_status = order.order_status
    order.order_status = next_status
    db.commit()
    db.refresh(order)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="ORDER_STATUS_UPDATED", user_id=current_user.id, resource=f"order/{order.id}", details=f"Status changed from {old_status} to {order.order_status}", ip_address=client_ip)

    return format_order_out(order)
