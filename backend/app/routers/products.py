import os
import uuid
import shutil
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query, UploadFile, File, Request
from sqlalchemy.orm import Session
from sqlalchemy import or_, func

from app.config import settings
from app.database import get_db
from app.models.user import User
from app.models.farmer import Farmer
from app.models.product import Product
from app.models.review import Review
from app.models.order import OrderItem
from app.models.cart import CartItem
from app.models.live import LiveStreamProduct
from app.schemas.product import ProductCreate, ProductUpdate, ProductOut, ProductApprovalUpdate
from app.services.auth import get_current_user, get_optional_current_user, require_roles
from app.services.audit import log_audit
from app.services.security import (
    ALLOWED_IMAGE_EXTENSIONS,
    MAX_UPLOAD_BYTES,
    verify_image_magic_bytes,
)

router = APIRouter(prefix="/products", tags=["Products"])

def format_product_out(p: Product, db: Session) -> ProductOut:
    reviews = db.query(Review).filter(Review.product_id == p.id).all()
    avg_rating = sum(r.rating for r in reviews) / len(reviews) if reviews else 0.0
    
    return ProductOut(
        id=p.id,
        farmer_id=p.farmer_id,
        name=p.name,
        category=p.category,
        description=p.description,
        price_pesewas=p.price_pesewas,
        price_ghs=p.price_pesewas / 100.0,
        unit=p.unit,
        quantity=p.quantity,
        location=p.location,
        images=p.images,
        availability_status=p.availability_status,
        approval_status=getattr(p, 'approval_status', 'PENDING') or 'PENDING',
        created_at=p.created_at,
        updated_at=p.updated_at,
        farmer_name=p.farmer.farm_name if p.farmer else None,
        farmer_phone=p.farmer.phone if p.farmer else None,
        average_rating=round(avg_rating, 1),
        review_count=len(reviews)
    )

@router.get("", response_model=List[ProductOut])
def list_products(
    search: Optional[str] = None,
    category: Optional[str] = None,
    location: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    farmer_id: Optional[int] = None,
    availability: Optional[str] = "available",
    approval_status: Optional[str] = None,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(Product)

    if availability and availability != "all":
        query = query.filter(Product.availability_status == availability)

    if farmer_id:
        query = query.filter(Product.farmer_id == farmer_id)
        is_owner_or_admin = False
        if current_user:
            if current_user.role == "admin":
                is_owner_or_admin = True
            else:
                owner_farmer = db.query(Farmer).filter(Farmer.user_id == current_user.id).first()
                if owner_farmer and owner_farmer.id == farmer_id:
                    is_owner_or_admin = True
        if is_owner_or_admin:
            if approval_status and approval_status != "all":
                query = query.filter(Product.approval_status == approval_status)
        else:
            query = query.filter(Product.approval_status == "APPROVED")
    elif current_user and current_user.role == "admin":
        if approval_status and approval_status != "all":
            query = query.filter(Product.approval_status == approval_status)
    else:
        # Public marketplace default: only show APPROVED products
        query = query.filter(Product.approval_status == "APPROVED")

    if category:
        query = query.filter(Product.category.ilike(f"%{category}%"))

    if location:
        query = query.filter(Product.location.ilike(f"%{location}%"))

    if min_price is not None:
        query = query.filter(Product.price_pesewas >= int(min_price * 100))

    if max_price is not None:
        query = query.filter(Product.price_pesewas <= int(max_price * 100))

    if search:
        search_filter = or_(
            Product.name.ilike(f"%{search}%"),
            Product.description.ilike(f"%{search}%"),
            Product.category.ilike(f"%{search}%"),
            Product.location.ilike(f"%{search}%")
        )
        query = query.filter(search_filter)

    products = query.order_by(Product.created_at.desc()).all()
    return [format_product_out(p, db) for p in products]

@router.get("/{id}", response_model=ProductOut)
def get_product(
    id: int,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    product = db.query(Product).filter(Product.id == id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    if getattr(product, "approval_status", "APPROVED") != "APPROVED":
        is_allowed = current_user and (
            current_user.role == "admin"
            or (product.farmer and product.farmer.user_id == current_user.id)
        )
        if not is_allowed:
            raise HTTPException(status_code=404, detail="Product not found")
    return format_product_out(product, db)

@router.post("", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(
    prod_in: ProductCreate,
    request: Request,
    current_user: User = Depends(require_roles(["farmer", "admin"])),
    db: Session = Depends(get_db)
):
    farmer = db.query(Farmer).filter(Farmer.user_id == current_user.id).first()
    if not farmer:
        if current_user.role == "admin":
            farmer = Farmer(
                user_id=current_user.id,
                farm_name="AGROCONNECT Verified Store",
                location=prod_in.location or "Takoradi, Western Region"
            )
            db.add(farmer)
            db.flush()
        else:
            raise HTTPException(status_code=400, detail="Farmer profile required before creating products")

    initial_approval = "APPROVED" if current_user.role == "admin" else "PENDING"

    product = Product(
        farmer_id=farmer.id,
        name=prod_in.name,
        category=prod_in.category,
        description=prod_in.description,
        price_pesewas=prod_in.price_pesewas,
        unit=prod_in.unit,
        quantity=prod_in.quantity,
        location=prod_in.location or farmer.location,
        images=prod_in.images,
        availability_status=prod_in.availability_status,
        approval_status=initial_approval
    )
    db.add(product)
    db.commit()
    db.refresh(product)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="PRODUCT_CREATED", user_id=current_user.id, resource=f"product/{product.id}", details=f"Product created ({initial_approval}): {product.name}", ip_address=client_ip)

    return format_product_out(product, db)

@router.put("/{id}", response_model=ProductOut)
def update_product(
    id: int,
    prod_in: ProductUpdate,
    request: Request,
    current_user: User = Depends(require_roles(["farmer", "admin"])),
    db: Session = Depends(get_db)
):
    product = db.query(Product).filter(Product.id == id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    if current_user.role != "admin" and product.farmer.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not have permission to modify this product")

    update_data = prod_in.model_dump(exclude_unset=True)
    if current_user.role != "admin":
        update_data.pop("approval_status", None)
        if product.approval_status == "REJECTED":
            product.approval_status = "PENDING"
    elif "approval_status" in update_data and update_data["approval_status"] not in ["PENDING", "APPROVED", "REJECTED"]:
        raise HTTPException(status_code=400, detail="Invalid approval_status. Must be PENDING, APPROVED, or REJECTED.")

    for key, val in update_data.items():
        setattr(product, key, val)

    db.commit()
    db.refresh(product)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="PRODUCT_UPDATED", user_id=current_user.id, resource=f"product/{product.id}", details=f"Product updated: {product.name}", ip_address=client_ip)

    return format_product_out(product, db)

@router.delete("/{id}")
def delete_product(
    id: int,
    request: Request,
    current_user: User = Depends(require_roles(["farmer", "admin"])),
    db: Session = Depends(get_db)
):
    product = db.query(Product).filter(Product.id == id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    if current_user.role != "admin" and product.farmer.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not have permission to delete this product")

    product_name = product.name
    db.query(CartItem).filter(CartItem.product_id == id).delete()
    db.query(LiveStreamProduct).filter(LiveStreamProduct.product_id == id).delete()
    db.delete(product)
    db.commit()

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="PRODUCT_DELETED", user_id=current_user.id, resource=f"product/{id}", details=f"Product deleted: {product_name}", ip_address=client_ip)

    return {"message": "Product removed successfully"}

@router.post("/upload-image")
async def upload_image(file: UploadFile = File(...)):
    """
    Accepts validated image uploads from devices with extension allowlist,
    magic-byte inspection (blocking SVG/HTML/XSS payloads), and 5 MB limit.
    """
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image format. Allowed formats: JPG, PNG, WebP, GIF, BMP, AVIF."
        )

    raw_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image exceeds the maximum allowed size of 5 MB."
        )
    if not verify_image_magic_bytes(raw_bytes):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file failed image integrity verification."
        )

    # Pure random UUID filename eliminates path traversal and filename injection
    filename = f"{uuid.uuid4().hex}{ext}"

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    filepath = os.path.join(settings.UPLOAD_DIR, filename)

    try:
        with open(filepath, "wb") as buffer:
            buffer.write(raw_bytes)
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to save image securely.")

    return {"url": f"/uploads/{filename}"}
