from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.product import ProductOut
from app.routers.products import format_product_out
from app.services.recommender import recommender_service
from app.services.auth import get_current_user

router = APIRouter(prefix="/recommendations", tags=["AI Recommendations"])

@router.get("", response_model=List[ProductOut])
def get_product_recommendations(
    limit: int = 6,
    db: Session = Depends(get_db)
):
    """
    Returns AI-assisted product recommendations (PRD Section 17 & 21).
    """
    products = recommender_service.get_recommendations(db=db, limit=limit)
    return [format_product_out(p, db) for p in products]

@router.get("/metrics", response_model=Dict[str, Any])
def get_ai_metrics(db: Session = Depends(get_db)):
    """
    Returns AI recommendation pipeline evaluation metrics (PRD Section 17.5).
    """
    return recommender_service.evaluate_model(db)
