from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models.user import User
from app.models.farmer import Farmer
from app.models.otp import OTPVerification
from app.schemas.auth import UserRegister, UserLogin, Token, UserOut, OTPRequest, OTPVerify
from app.services.auth import (
    verify_password,
    get_password_hash,
    create_access_token,
    get_current_user
)
from app.services.audit import log_audit
from app.services.crypto import encrypt_value, decrypt_value

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/send-otp")
def send_otp(req: OTPRequest, request: Request, db: Session = Depends(get_db)):
    identifier = req.identifier.strip().lower()
    if not identifier:
        raise HTTPException(status_code=400, detail="Identifier (email or phone) is required.")

    # Create new OTP verification record
    otp_record = OTPVerification.create_otp_record(identifier=identifier, purpose=req.purpose, validity_minutes=10)
    db.add(otp_record)
    db.commit()
    db.refresh(otp_record)

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="OTP_SENT", resource="auth/send-otp", ip_address=client_ip, details=f"OTP dispatched to {identifier} for {req.purpose}")

    # In production, dispatch via SMS/Email gateway.
    # In academic demonstration & testing mode, return code in response for seamless UI display & testing.
    return {
        "success": True,
        "message": f"Verification OTP code sent to {identifier}. Valid for 10 minutes.",
        "otp_code": otp_record.otp_code,
        "expires_at": otp_record.expires_at.isoformat()
    }

@router.post("/verify-otp")
def verify_otp(req: OTPVerify, request: Request, db: Session = Depends(get_db)):
    identifier = req.identifier.strip().lower()
    record = (
        db.query(OTPVerification)
        .filter(
            OTPVerification.identifier == identifier,
            OTPVerification.purpose == req.purpose,
            OTPVerification.is_verified == False
        )
        .order_by(OTPVerification.id.desc())
        .first()
    )

    if not record or not record.is_valid(req.otp_code):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired OTP code. Please request a new code."
        )

    record.is_verified = True
    db.commit()

    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="OTP_VERIFIED", resource="auth/verify-otp", ip_address=client_ip, details=f"OTP verified successfully for {identifier}")

    return {
        "success": True,
        "verified": True,
        "message": "OTP verified successfully. You may proceed with registration or authentication."
    }

@router.post("/register", response_model=Token)
def register(user_in: UserRegister, request: Request, db: Session = Depends(get_db)):
    # Prevent unauthorized privilege escalation
    if user_in.role == "admin" or user_in.role not in ["buyer", "farmer", "delivery_agent"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="System Administrator accounts cannot be self-registered publicly. Administrators must log in using system master credentials."
        )

    # Trust & Compliance Verification: Farmers and Delivery Agents must supply National ID (Ghana Card / ID)
    if user_in.role in ["farmer", "delivery_agent"]:
        if not user_in.national_id or not user_in.national_id.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"National ID (Ghana Card / Citizen ID) is strictly required for {user_in.role.replace('_', ' ')} registration to improve trust and accountability."
            )

    # Normalize email: trim leading/trailing whitespace and convert to lowercase
    normalized_email = user_in.email.strip().lower()

    # Validate OTP verification for all roles (farmer, buyer, delivery_agent)
    # Check if an OTP was verified for this email, or if a valid otp_code was passed directly
    if user_in.otp_code:
        otp_rec = (
            db.query(OTPVerification)
            .filter(
                OTPVerification.identifier == normalized_email,
                OTPVerification.purpose == "registration"
            )
            .order_by(OTPVerification.id.desc())
            .first()
        )
        if not otp_rec or not otp_rec.is_valid(user_in.otp_code):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired OTP verification code. Please request an OTP and verify your account."
            )
        otp_rec.is_verified = True
    else:
        # Check if verified recently
        verified_rec = (
            db.query(OTPVerification)
            .filter(
                OTPVerification.identifier == normalized_email,
                OTPVerification.purpose == "registration",
                OTPVerification.is_verified == True
            )
            .first()
        )
        if not verified_rec:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Security Verification: Please verify your email with a one-time OTP code before creating an account."
            )

    # Validate existing email (case-insensitive)
    existing_user = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists. Please sign in or use another email."
        )

    # Encrypt sensitive personal information at rest:
    # 1. Phone number
    # 2. Address / Location
    # 3. National ID
    clean_phone = user_in.phone_number.strip() if user_in.phone_number else None
    encrypted_phone = encrypt_value(clean_phone) if clean_phone else None

    clean_location = (user_in.location or "Takoradi, Western Region").strip()
    encrypted_location = encrypt_value(clean_location)

    clean_national_id = user_in.national_id.strip() if user_in.national_id else None
    encrypted_national_id = encrypt_value(clean_national_id) if clean_national_id else None

    # Create new user
    hashed_pwd = get_password_hash(user_in.password)
    user = User(
        email=normalized_email,
        hashed_password=hashed_pwd,
        full_name=user_in.full_name.strip(),
        phone_number=encrypted_phone,
        role=user_in.role,
        location=encrypted_location,
        national_id=encrypted_national_id,
        is_verified=True,
        is_active=True
    )
    db.add(user)
    db.flush()

    # If registered as farmer, automatically create farmer profile with encrypted contact & location
    if user.role == "farmer":
        farmer = Farmer(
            user_id=user.id,
            farm_name=(user_in.farm_name or f"{user.full_name}'s Farm").strip(),
            phone=encrypted_phone,
            location=encrypted_location,
            business_description=(user_in.farm_description or "Producer of quality, fresh agricultural produce.").strip()
        )
        db.add(farmer)

    db.commit()
    db.refresh(user)

    # Log audit
    client_ip = request.client.host if request.client else "unknown"
    log_audit(db, action="USER_LOGIN", user_id=user.id, resource="auth/register", ip_address=client_ip, details=f"New user registered with role {user.role} (OTP & National ID Verified, Sensitive Data Encrypted)")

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
