from datetime import datetime, timedelta, timezone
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
    get_current_user,
    get_token_claims,
    oauth2_scheme,
)
from app.services.audit import log_audit
from app.services.crypto import encrypt_value, decrypt_value
from app.services.otp_service import dispatch_otp
from app.services.security import (
    enforce_rate_limit,
    get_client_ip,
    mask_identifier,
    security_state,
    validate_password_strength,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/send-otp")
def send_otp(req: OTPRequest, request: Request, db: Session = Depends(get_db)):
    identifier = req.identifier.strip().lower()
    if not identifier:
        raise HTTPException(status_code=400, detail="Identifier (email or phone) is required.")

    client_ip = get_client_ip(request)
    enforce_rate_limit(
        f"otp_send:{client_ip}:{identifier}",
        max_requests=5,
        window_seconds=900,
        detail="Too many OTP requests. Please wait 15 minutes before requesting another code.",
    )

    # Invalidate older unverified OTPs for the same identifier + purpose
    db.query(OTPVerification).filter(
        OTPVerification.identifier == identifier,
        OTPVerification.purpose == req.purpose,
        OTPVerification.is_verified == False,
    ).delete(synchronize_session=False)
    security_state.clear_otp_failures(f"{identifier}:{req.purpose}")

    # Create new OTP verification record
    otp_record = OTPVerification.create_otp_record(identifier=identifier, purpose=req.purpose, validity_minutes=10)
    db.add(otp_record)
    db.commit()
    db.refresh(otp_record)

    # Dispatch OTP directly to user's mobile device via SMS or Email
    dispatch_res = dispatch_otp(identifier=identifier, otp_code=otp_record.otp_code, validity_minutes=10)

    log_audit(
        db,
        action="OTP_SENT",
        resource="auth/send-otp",
        ip_address=client_ip,
        details=f"OTP dispatched to {mask_identifier(identifier)} via {dispatch_res['channel']} for {req.purpose}",
    )

    channel_name = "SMS text message" if dispatch_res["channel"] == "sms" else "email inbox"
    return {
        "success": True,
        "message": f"Verification code sent to your mobile device via {channel_name} ({dispatch_res['masked_identifier']}). Please check your device.",
        "channel": dispatch_res["channel"],
        "masked_identifier": dispatch_res["masked_identifier"],
        "expires_at": otp_record.expires_at.isoformat()
    }

@router.post("/verify-otp")
def verify_otp(req: OTPVerify, request: Request, db: Session = Depends(get_db)):
    identifier = req.identifier.strip().lower()
    client_ip = get_client_ip(request)
    enforce_rate_limit(
        f"otp_verify_ip:{client_ip}",
        max_requests=25,
        window_seconds=600,
        detail="Too many verification attempts. Please wait a few minutes.",
    )
    otp_key = f"{identifier}:{req.purpose}"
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
        if security_state.record_otp_failure(otp_key, max_attempts=5) and record:
            db.delete(record)
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many invalid OTP attempts. This code has been invalidated — please request a new code."
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired OTP code. Please request a new code."
        )

    security_state.clear_otp_failures(otp_key)
    record.is_verified = True
    db.commit()

    log_audit(
        db,
        action="OTP_VERIFIED",
        resource="auth/verify-otp",
        ip_address=client_ip,
        details=f"OTP verified successfully for {mask_identifier(identifier)}",
    )

    return {
        "success": True,
        "verified": True,
        "message": "OTP verified successfully. You may proceed with registration or authentication."
    }

@router.post("/register", response_model=Token)
def register(user_in: UserRegister, request: Request, db: Session = Depends(get_db)):
    client_ip = get_client_ip(request)
    enforce_rate_limit(
        f"register_ip:{client_ip}",
        max_requests=15,
        window_seconds=900,
        detail="Too many registration attempts from this network. Please try again later.",
    )
    # Prevent unauthorized privilege escalation
    if user_in.role == "admin" or user_in.role not in ["buyer", "farmer", "delivery_agent", "transporter"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="System Administrator accounts cannot be self-registered publicly. Administrators must log in using system master credentials."
        )

    # Enforce strong password policy to resist cracking
    validate_password_strength(user_in.password)

    # Trust & Compliance Verification: Farmers and Transporters must supply National ID (Ghana Card / ID)
    if user_in.role in ["farmer", "delivery_agent", "transporter"]:
        if not user_in.national_id or not user_in.national_id.strip():
            role_label = "Transporter" if user_in.role in ["delivery_agent", "transporter"] else "Farmer"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"National ID (Ghana Card / Citizen ID) is strictly required for {role_label} registration to improve trust and accountability."
            )

    # Normalize email: trim leading/trailing whitespace and convert to lowercase
    normalized_email = user_in.email.strip().lower()

    # Validate OTP verification for all roles (farmer, buyer, delivery_agent)
    now = datetime.now(timezone.utc)
    is_otp_ok = False

    # 1. Check if user already completed verification via /api/auth/verify-otp
    verified_rec = (
        db.query(OTPVerification)
        .filter(
            OTPVerification.identifier == normalized_email,
            OTPVerification.purpose == "registration",
            OTPVerification.is_verified == True
        )
        .order_by(OTPVerification.id.desc())
        .first()
    )
    if verified_rec:
        exp = verified_rec.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        # Allow grace period of 30 minutes after verification to complete registration form
        if now <= exp + timedelta(minutes=30):
            is_otp_ok = True

    # 2. Check if an unverified OTP record matches the provided code directly
    if not is_otp_ok and user_in.otp_code:
        unverified_rec = (
            db.query(OTPVerification)
            .filter(
                OTPVerification.identifier == normalized_email,
                OTPVerification.purpose == "registration"
            )
            .order_by(OTPVerification.id.desc())
            .first()
        )
        if unverified_rec and unverified_rec.is_valid(user_in.otp_code):
            unverified_rec.is_verified = True
            db.commit()
            is_otp_ok = True

    if not is_otp_ok:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired OTP verification code. Please request an OTP and verify your account."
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
    client_ip = get_client_ip(request)
    lock_key = f"login:{client_ip}:{normalized_email}"

    is_locked, retry_after = security_state.is_locked_out(lock_key)
    if is_locked:
        log_audit(
            db,
            action="LOGIN_LOCKED",
            resource="auth/login",
            ip_address=client_ip,
            details=f"Blocked login attempt during brute-force lockout for {mask_identifier(normalized_email)}",
            status="FAILED",
        )
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many failed login attempts. Account temporarily locked for {max(1, retry_after // 60)} minute(s).",
            headers={"Retry-After": str(retry_after)},
        )

    user = db.query(User).filter(func.lower(User.email) == normalized_email).first()

    if not user:
        security_state.record_failed_login(lock_key, max_attempts=5, window_seconds=900, lockout_seconds=900)
        log_audit(db, action="USER_LOGIN", resource="auth/login", ip_address=client_ip, details=f"Failed login attempt: email '{mask_identifier(normalized_email)}' not found", status="FAILED")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"No account found with email '{normalized_email}'. Please check your spelling or register a new account.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not verify_password(login_in.password, user.hashed_password):
        locked, remaining_or_secs = security_state.record_failed_login(
            lock_key, max_attempts=5, window_seconds=900, lockout_seconds=900
        )
        log_audit(
            db,
            action="LOGIN_LOCKED" if locked else "USER_LOGIN",
            user_id=user.id,
            resource="auth/login",
            ip_address=client_ip,
            details=(
                f"Account temporarily locked after 5 failed password attempts for {mask_identifier(normalized_email)}"
                if locked
                else f"Failed login attempt: incorrect password ({remaining_or_secs} attempt(s) left)"
            ),
            status="FAILED",
        )
        if locked:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many failed login attempts. Account temporarily locked for 15 minutes.",
                headers={"Retry-After": str(remaining_or_secs)},
            )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password for this account. Please verify your password and try again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(status_code=403, detail="User account is deactivated. Please contact support.")

    security_state.clear_failed_logins(lock_key)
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
def logout(
    request: Request,
    token: str = Depends(oauth2_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        claims = get_token_claims(token)
        jti = claims.get("jti")
        exp = float(claims.get("exp") or 0)
        if jti:
            security_state.revoke_token(jti, exp)
    except Exception:
        pass
    client_ip = get_client_ip(request)
    log_audit(db, action="USER_LOGOUT", user_id=current_user.id, resource="auth/logout", ip_address=client_ip, details="User logged out and token revoked")
    return {"message": "Successfully logged out"}
