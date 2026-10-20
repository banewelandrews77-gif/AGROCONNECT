from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models.user import User
from app.models.farmer import Farmer
from app.schemas.auth import UserRegister, UserLogin, Token, UserOut
from app.services.auth import (
    verify_password,
    get_password_hash,
    create_access_token,
    get_current_user
)
from app.services.audit import log_audit

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register", response_model=Token)
def register(user_in: UserRegister, request: Request, db: Session = Depends(get_db)):
    # Prevent unauthorized privilege escalation
    if user_in.role == "admin" or user_in.role not in ["buyer", "farmer", "delivery_agent"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="System Administrator accounts cannot be self-registered publicly. Administrators must log in using system master credentials."
        )

    # Normalize email: trim leading/trailing whitespace and convert to lowercase
    normalized_email = user_in.email.strip().lower()

    # Validate existing email (case-insensitive)
    existing_user = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists. Please sign in or use another email."
        )

    # Create new user
    hashed_pwd = get_password_hash(user_in.password)
    user = User(
        email=normalized_email,
        hashed_password=hashed_pwd,
        full_name=user_in.full_name.strip(),
        phone_number=user_in.phone_number.strip() if user_in.phone_number else None,
        role=user_in.role,
        location=(user_in.location or "Takoradi, Western Region").strip(),
        is_active=True
    )
    db.add(user)
    db.flush()

    # If registered as farmer, automatically create farmer profile
    if user.role == "farmer":
        farmer = Farmer(
            user_id=user.id,
            farm_name=(user_in.farm_name or f"{user.full_name}'s Farm").strip(),
            phone=user.phone_number,
            location=user.location or "Takoradi",
            business_description=(user_in.farm_description or "Producer of quality, fresh agricultural produce.").strip()
        )
        db.add(farmer)

    db.commit()
    db.refresh(user)

    # Log audit
    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="USER_LOGIN", user_id=user.id, resource="auth/register", ip_address=client_ip, details=f"New user registered with role {user.role}")

    # Generate JWT
    token = create_access_token(data={"sub": user.email, "user_id": user.id, "role": user.role})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user
    }

@router.post("/login", response_model=Token)
def login(login_in: UserLogin, request: Request, db: Session = Depends(get_db)):
    # Normalize email: trim leading/trailing whitespace and convert to lowercase
    normalized_email = login_in.email.strip().lower()
    user = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    client_ip = request.client.host if request.client else "unknown"

    if not user:
        log_audit(db, action="USER_LOGIN", resource="auth/login", ip_address=client_ip, details=f"Failed login attempt: email '{normalized_email}' not found", status="FAILED")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"No account found with email '{normalized_email}'. Please check your spelling or register a new account.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not verify_password(login_in.password, user.hashed_password):
        log_audit(db, action="USER_LOGIN", user_id=user.id, resource="auth/login", ip_address=client_ip, details=f"Failed login attempt: incorrect password for {normalized_email}", status="FAILED")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password for this account. Please verify your password and try again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(status_code=400, detail="User account is deactivated. Please contact support.")

    log_audit(db, action="USER_LOGIN", user_id=user.id, resource="auth/login", ip_address=client_ip, details="Successful login")
    token = create_access_token(data={"sub": user.email, "user_id": user.id, "role": user.role})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user
    }

@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user

@router.post("/logout")
def logout(request: Request, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="USER_LOGOUT", user_id=current_user.id, resource="auth/logout", ip_address=client_ip, details="User logged out")
    return {"message": "Successfully logged out"}
