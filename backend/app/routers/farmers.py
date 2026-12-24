from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.farmer import Farmer, FarmerPaymentAccount
from app.models.payment import PaymentSplit
from app.models.live import LiveStream
from app.schemas.farmer import (
    FarmerOut,
    FarmerUpdate,
    FarmerPaymentAccountCreate,
    FarmerPaymentAccountOut
)
from app.schemas.payment import FarmerSettlementOut
from app.schemas.live import LiveStreamOut
from app.routers.live import format_stream_out
from app.services.auth import get_current_user, require_roles
from app.services.paystack import paystack_service
from app.services.crypto import encrypt_value, decrypt_value

router = APIRouter(prefix="/farmers", tags=["Farmers"])

@router.get("", response_model=List[FarmerOut])
def list_farmers(db: Session = Depends(get_db)):
    farmers = db.query(Farmer).all()
    return farmers

@router.get("/me", response_model=FarmerOut)
def get_my_farmer_profile(
    current_user: User = Depends(require_roles(["farmer", "admin"])),
    db: Session = Depends(get_db)
):
    farmer = db.query(Farmer).filter(Farmer.user_id == current_user.id).first()
    if not farmer:
        # Create one if missing
        farmer = Farmer(
            user_id=current_user.id,
            farm_name=f"{current_user.full_name}'s Farm",
            location=current_user.location or "Takoradi"
        )
        db.add(farmer)
        db.commit()
        db.refresh(farmer)
    return farmer

@router.get("/{id}", response_model=FarmerOut)
def get_farmer(id: int, db: Session = Depends(get_db)):
    farmer = db.query(Farmer).filter(Farmer.id == id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")
    return farmer

@router.put("/me", response_model=FarmerOut)
def update_my_farmer_profile(
    update_data: FarmerUpdate,
    current_user: User = Depends(require_roles(["farmer", "admin"])),
    db: Session = Depends(get_db)
):
    farmer = db.query(Farmer).filter(Farmer.user_id == current_user.id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer profile not found")

    for key, value in update_data.model_dump(exclude_unset=True).items():
        setattr(farmer, key, value)

    db.commit()
    db.refresh(farmer)
    return farmer

@router.post("/me/payment-account", response_model=FarmerPaymentAccountOut)
async def create_or_link_payment_account(
    account_in: FarmerPaymentAccountCreate,
    current_user: User = Depends(require_roles(["farmer", "admin"])),
    db: Session = Depends(get_db)
):
    """
    Onboards or updates the farmer's Paystack settlement account (PRD Section 11.2 & 21.1)
    """
    farmer = db.query(Farmer).filter(Farmer.user_id == current_user.id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer profile not found")

    # Generate or fetch subaccount from Paystack
    subaccount_code = account_in.subaccount_code
    if not subaccount_code:
        sub_data = await paystack_service.create_farmer_subaccount(
            business_name=account_in.business_name,
            settlement_bank=account_in.settlement_bank,
            account_number=account_in.account_number,
            db=db
        )
        subaccount_code = sub_data.get("subaccount_code", f"ACCT_sub_{farmer.id}")

    existing_account = db.query(FarmerPaymentAccount).filter(FarmerPaymentAccount.farmer_id == farmer.id).first()
    if existing_account:
        existing_account.business_name = account_in.business_name
        existing_account.settlement_bank = encrypt_value(account_in.settlement_bank.strip())
        existing_account.account_number = encrypt_value(account_in.account_number.strip())
        existing_account.subaccount_code = subaccount_code
        existing_account.verification_status = "verified"
        existing_account.is_active = True
        db.commit()
        db.refresh(existing_account)
        return existing_account

    new_account = FarmerPaymentAccount(
        farmer_id=farmer.id,
        provider="paystack",
        subaccount_code=subaccount_code,
        business_name=account_in.business_name,
        settlement_bank=encrypt_value(account_in.settlement_bank.strip()),
        account_number=encrypt_value(account_in.account_number.strip()),
        currency="GHS",
        verification_status="verified",
        is_active=True
    )
    db.add(new_account)
    db.commit()
    db.refresh(new_account)
    return new_account

@router.get("/{id}/settlements", response_model=List[FarmerSettlementOut])
def get_farmer_settlements(
    id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    View authorized farmer settlement history (PRD Section 21.1)
    """
    farmer = db.query(Farmer).filter(Farmer.id == id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")

    # Authorization check: only this farmer or admin can view settlements
    if current_user.role != "admin" and farmer.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized to view these settlement records")

    splits = db.query(PaymentSplit).filter(PaymentSplit.farmer_id == id).order_by(PaymentSplit.created_at.desc()).all()
    
    results = []
    for split in splits:
        results.append({
            "id": split.id,
            "order_id": split.payment.order_id if split.payment else 0,
            "payment_reference": split.payment.reference if split.payment else "N/A",
            "subaccount_code": split.subaccount_code,
            "farmer_share_pesewas": split.farmer_share_pesewas,
            "farmer_share_ghs": split.farmer_share_pesewas / 100.0,
            "platform_fee_pesewas": split.platform_fee_pesewas,
            "platform_fee_ghs": split.platform_fee_pesewas / 100.0,
            "settlement_status": split.settlement_status,
            "created_at": split.created_at
        })
    return results

@router.get("/me/live/streams", response_model=List[LiveStreamOut])
def get_my_live_streams(
    current_user: User = Depends(require_roles(["farmer", "admin"])),
    db: Session = Depends(get_db)
):
    """
    LS-FR-014: Retrieve the signed-in farmer's live streaming session history and basic metrics.
    """
    farmer = db.query(Farmer).filter(Farmer.user_id == current_user.id).first()
    if not farmer:
        return []

    streams = (
        db.query(LiveStream)
        .filter(LiveStream.farmer_id == farmer.id)
        .order_by(LiveStream.created_at.desc())
        .all()
    )
    return [format_stream_out(s, db) for s in streams]
