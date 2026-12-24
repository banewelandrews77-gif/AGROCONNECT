from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.cart import CartItem
from app.models.product import Product
from app.schemas.cart import CartItemCreate, CartItemUpdate, CartItemOut
from app.services.auth import require_roles

router = APIRouter(prefix="/cart", tags=["Shopping Cart"])

@router.get("")
def get_cart(current_user: User = Depends(require_roles(["buyer", "admin"])), db: Session = Depends(get_db)):
    items = db.query(CartItem).filter(CartItem.user_id == current_user.id).all()
    
    formatted_items = []
    total_pesewas = 0

    for item in items:
        p = item.product
        if not p:
            continue
        subtotal_pesewas = int(p.price_pesewas * item.quantity)
        total_pesewas += subtotal_pesewas
        
        formatted_items.append({
            "id": item.id,
            "product_id": item.product_id,
            "product_name": p.name,
            "category": p.category,
            "unit": p.unit,
            "unit_price_pesewas": p.price_pesewas,
            "unit_price_ghs": p.price_pesewas / 100.0,
            "quantity": item.quantity,
            "subtotal_pesewas": subtotal_pesewas,
            "subtotal_ghs": subtotal_pesewas / 100.0,
            "image": p.images.split(",")[0] if p.images else None,
            "farmer_name": p.farmer.farm_name if p.farmer else "Unknown Farm",
            "available_stock": p.quantity
        })

    return {
        "items": formatted_items,
        "total_items": len(formatted_items),
        "total_pesewas": total_pesewas,
        "total_ghs": round(total_pesewas / 100.0, 2)
    }

@router.post("/items")
def add_to_cart(
    item_in: CartItemCreate,
    current_user: User = Depends(require_roles(["buyer", "admin"])),
    db: Session = Depends(get_db)
):
    product = db.query(Product).filter(Product.id == item_in.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    if getattr(product, "approval_status", "APPROVED") != "APPROVED":
        raise HTTPException(status_code=400, detail="Product is awaiting admin approval and is not yet live")

    # FR-CART-03: Validate product availability
    if product.availability_status != "available" or product.quantity <= 0:
        raise HTTPException(status_code=400, detail="Product is currently out of stock")

    if item_in.quantity > product.quantity:
        raise HTTPException(
            status_code=400,
            detail=f"Only {product.quantity} {product.unit} available in stock"
        )

    existing_item = db.query(CartItem).filter(
        CartItem.user_id == current_user.id,
        CartItem.product_id == item_in.product_id
    ).first()

    if existing_item:
        new_quantity = existing_item.quantity + item_in.quantity
        if new_quantity > product.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot add {item_in.quantity}. Total would exceed stock limit of {product.quantity}"
            )
        existing_item.quantity = new_quantity
    else:
        cart_entry = CartItem(
            user_id=current_user.id,
            product_id=item_in.product_id,
            quantity=item_in.quantity
        )
        db.add(cart_entry)

    db.commit()
    return {"message": "Product added to cart"}

@router.put("/items/{id}")
def update_cart_item(
    id: int,
    item_in: CartItemUpdate,
    current_user: User = Depends(require_roles(["buyer", "admin"])),
    db: Session = Depends(get_db)
):
    cart_item = db.query(CartItem).filter(CartItem.id == id, CartItem.user_id == current_user.id).first()
    if not cart_item:
        raise HTTPException(status_code=404, detail="Cart item not found")

    if item_in.quantity > cart_item.product.quantity:
        raise HTTPException(
            status_code=400,
            detail=f"Only {cart_item.product.quantity} available in stock"
        )

    cart_item.quantity = item_in.quantity
    db.commit()
    return {"message": "Cart item quantity updated"}

@router.delete("/items/{id}")
def remove_cart_item(
    id: int,
    current_user: User = Depends(require_roles(["buyer", "admin"])),
    db: Session = Depends(get_db)
):
    cart_item = db.query(CartItem).filter(CartItem.id == id, CartItem.user_id == current_user.id).first()
    if not cart_item:
        raise HTTPException(status_code=404, detail="Cart item not found")

    db.delete(cart_item)
    db.commit()
    return {"message": "Item removed from cart"}

@router.delete("")
def clear_cart(
    current_user: User = Depends(require_roles(["buyer", "admin"])),
    db: Session = Depends(get_db)
):
    db.query(CartItem).filter(CartItem.user_id == current_user.id).delete()
    db.commit()
    return {"message": "Cart cleared"}
