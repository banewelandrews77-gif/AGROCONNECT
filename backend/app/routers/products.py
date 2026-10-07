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
from app.schemas.product import ProductCreate, ProductUpdate, ProductOut
from app.services.auth import get_current_user, require_roles
from app.services.audit import log_audit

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
    db: Session = Depends(get_db)
):
    query = db.query(Product)

    if availability and availability != "all":
        query = query.filter(Product.availability_status == availability)

    if farmer_id:
        query = query.filter(Product.farmer_id == farmer_id)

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
def get_product(id: int, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == id).first()
    if not product:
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
        raise HTTPException(status_code=400, detail="Farmer profile required before creating products")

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
        availability_status=prod_in.availability_status
    )
    db.add(product)
    db.commit()
    db.refresh(product)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="PRODUCT_CREATED", user_id=current_user.id, resource=f"product/{product.id}", details=f"Product created: {product.name}", ip_address=client_ip)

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

    for key, val in prod_in.model_dump(exclude_unset=True).items():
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
    db.delete(product)
    db.commit()

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="PRODUCT_DELETED", user_id=current_user.id, resource=f"product/{id}", details=f"Product deleted: {product_name}", ip_address=client_ip)

    return {"message": "Product removed successfully"}

@router.post("/upload-image")
async def upload_image(file: UploadFile = File(...)):
    """
    Accepts direct image uploads from devices (mobile camera or gallery / desktop)
    """
    allowed_exts = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".bmp"}
    ext = os.path.splitext(file.filename or "")[1].lower()
    
    # Check mime type or extension
    if ext not in allowed_exts and not (file.content_type and file.content_type.startswith("image/")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image format. Allowed formats: JPG, PNG, WebP, GIF, AVIF."
        )

    safe_basename = os.path.basename(file.filename or f"produce{ext or '.jpg'}").replace(" ", "_")
    filename = f"{uuid.uuid4().hex}_{safe_basename}"
    
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    filepath = os.path.join(settings.UPLOAD_DIR, filename)

    try:
        with open(filepath, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save image: {str(e)}")

    return {"url": f"/uploads/{filename}"}
