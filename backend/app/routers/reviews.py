from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.product import Product
from app.models.order import Order, OrderItem
from app.models.review import Review
from app.schemas.review import ReviewCreate, ReviewOut
from app.services.auth import get_current_user

router = APIRouter(prefix="", tags=["Reviews"])

@router.post("/reviews", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def create_review(
    review_in: ReviewCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Creates a verified review for a purchased product (PRD Section 15).
    """
    # Verify product exists
    product = db.query(Product).filter(Product.id == review_in.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    # Verify order exists and belongs to user
    order = db.query(Order).filter(Order.id == review_in.order_id, Order.buyer_id == current_user.id).first()
    if not order:
        raise HTTPException(status_code=403, detail="Order not found or does not belong to you")

    # Verify order contains this product
    order_item = db.query(OrderItem).filter(
        OrderItem.order_id == order.id,
        OrderItem.product_id == review_in.product_id
    ).first()
    if not order_item:
        raise HTTPException(status_code=400, detail="This product was not part of the specified order")

    # Check if already reviewed
    existing_review = db.query(Review).filter(
        Review.product_id == review_in.product_id,
        Review.buyer_id == current_user.id,
        Review.order_id == review_in.order_id
    ).first()
    if existing_review:
        raise HTTPException(status_code=400, detail="You have already submitted a review for this purchase")

    review = Review(
        product_id=review_in.product_id,
        buyer_id=current_user.id,
        order_id=review_in.order_id,
        rating=review_in.rating,
        comment=review_in.comment
    )
    db.add(review)
    db.commit()
    db.refresh(review)

    return ReviewOut(
        id=review.id,
        product_id=review.product_id,
        buyer_id=review.buyer_id,
        order_id=review.order_id,
        rating=review.rating,
        comment=review.comment,
        created_at=review.created_at,
        buyer_name=current_user.full_name
    )

@router.get("/products/{id}/reviews", response_model=List[ReviewOut])
def get_product_reviews(id: int, db: Session = Depends(get_db)):
    reviews = db.query(Review).filter(Review.product_id == id).order_by(Review.created_at.desc()).all()
    results = []
    for r in reviews:
        results.append(ReviewOut(
            id=r.id,
            product_id=r.product_id,
            buyer_id=r.buyer_id,
            order_id=r.order_id,
            rating=r.rating,
            comment=r.comment,
            created_at=r.created_at,
            buyer_name=r.buyer.full_name if r.buyer else "Verified Buyer"
        ))
    return results
