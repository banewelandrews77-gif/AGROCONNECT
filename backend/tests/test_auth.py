from app.models import User, OTPVerification
from app.services.crypto import is_encrypted

def get_db_otp(db_session, identifier: str) -> str:
    rec = (
        db_session.query(OTPVerification)
        .filter(OTPVerification.identifier == identifier.strip().lower())
        .order_by(OTPVerification.id.desc())
        .first()
    )
    return rec.otp_code if rec else ""

def test_otp_request_and_verify(client, db_session):
    email = "test.otp@agroconnect.com"
    # Send OTP (dispatched to mobile device / email without leaking code in response)
    res_send = client.post("/api/auth/send-otp", json={"identifier": email, "purpose": "registration"})
    assert res_send.status_code == 200
    otp_data = res_send.json()
    assert otp_data["success"] is True
    assert "otp_code" not in otp_data  # Verified: code is not generated on site / leaked in API response
    assert "masked_identifier" in otp_data

    # Retrieve code sent to user's device from database
    code = get_db_otp(db_session, email)
    assert len(code) == 6

    # Verify OTP
    res_verify = client.post("/api/auth/verify-otp", json={"identifier": email, "otp_code": code, "purpose": "registration"})
    assert res_verify.status_code == 200
    assert res_verify.json()["verified"] is True

def test_register_requires_otp(client):
    # Registration attempt without prior OTP should fail with 400
    payload = {
        "full_name": "No OTP Buyer",
        "email": "no.otp@agroconnect.com",
        "password": "securePassword123",
        "role": "buyer",
        "location": "Takoradi"
    }
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 400
    assert "OTP" in response.json()["detail"]

def test_farmer_registration_requires_national_id(client, db_session):
    email = "farmer.noid@agroconnect.com"
    # Request OTP to device
    client.post("/api/auth/send-otp", json={"identifier": email, "purpose": "registration"})
    code = get_db_otp(db_session, email)

    # Registration without national_id should fail
    payload = {
        "full_name": "Farmer Without ID",
        "email": email,
        "password": "securePassword123",
        "role": "farmer",
        "location": "Takoradi",
        "otp_code": code
    }
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 400
    assert "National ID" in response.json()["detail"]

def test_delivery_agent_registration_requires_national_id(client, db_session):
    email = "agent.noid@agroconnect.com"
    client.post("/api/auth/send-otp", json={"identifier": email, "purpose": "registration"})
    code = get_db_otp(db_session, email)

    payload = {
        "full_name": "Agent Without ID",
        "email": email,
        "password": "securePassword123",
        "role": "delivery_agent",
        "location": "Takoradi",
        "otp_code": code
    }
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 400
    assert "National ID" in response.json()["detail"]

def test_register_new_user_with_encryption(client, db_session):
    email = "kweku.baah@agroconnect.com"
    client.post("/api/auth/send-otp", json={"identifier": email, "purpose": "registration"})
    code = get_db_otp(db_session, email)

    payload = {
        "full_name": "Kweku Baah",
        "email": email,
        "password": "securePassword123",
        "phone_number": "+233241234567",
        "role": "farmer",
        "location": "Sekondi-Takoradi, Western Region",
        "national_id": "GHA-123456789-0",
        "otp_code": code
    }
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["email"] == email
    assert data["user"]["role"] == "farmer"
    # Decrypted in API response for authorized consumer
    assert data["user"]["phone_number"] == "+233241234567"
    assert data["user"]["location"] == "Sekondi-Takoradi, Western Region"
    assert data["user"]["national_id"] == "GHA-123456789-0"

    # Verify at rest in database: phone, location, and national_id MUST be encrypted
    user_in_db = db_session.query(User).filter(User.email == email).first()
    assert user_in_db is not None
    assert is_encrypted(user_in_db.phone_number)
    assert is_encrypted(user_in_db.location)
    assert is_encrypted(user_in_db.national_id)

def test_register_duplicate_email(client, db_session):
    email = "kweku.baah@agroconnect.com"
    client.post("/api/auth/send-otp", json={"identifier": email, "purpose": "registration"})
    code = get_db_otp(db_session, email)

    payload = {
        "full_name": "Duplicate User",
        "email": email,
        "password": "securePassword123",
        "role": "buyer",
        "otp_code": code
    }
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 400
    assert "already exists" in response.json()["detail"]

def test_login_valid_credentials(client, test_users):
    payload = {
        "email": test_users["buyer"].email,
        "password": "password123"
    }
    response = client.post("/api/auth/login", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["email"] == test_users["buyer"].email

def test_login_invalid_password(client, test_users):
    payload = {
        "email": test_users["buyer"].email,
        "password": "wrongPassword"
    }
    response = client.post("/api/auth/login", json=payload)
    assert response.status_code == 401

def test_get_me_authenticated(client, buyer_token, test_users):
    headers = {"Authorization": f"Bearer {buyer_token}"}
    response = client.get("/api/auth/me", headers=headers)
    assert response.status_code == 200
    assert response.json()["email"] == test_users["buyer"].email

def test_public_admin_registration_forbidden(client, db_session):
    email = "intruder@agroconnect.com"
    client.post("/api/auth/send-otp", json={"identifier": email, "purpose": "registration"})
    code = get_db_otp(db_session, email)

    payload = {
        "full_name": "Intruder User",
        "email": email,
        "password": "hackerPassword123",
        "role": "admin",
        "location": "Takoradi",
        "otp_code": code
    }
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 403
    assert "Administrator" in response.json()["detail"]

def test_login_case_insensitive_and_whitespace_tolerant(client, db_session):
    email = "kwabena.farmer@agroconnect.com"
    client.post("/api/auth/send-otp", json={"identifier": email, "purpose": "registration"})
    code = get_db_otp(db_session, email)

    # Register with mixed case and leading/trailing spaces
    reg_payload = {
        "full_name": "Kwabena CaseTest",
        "email": "  Kwabena.Farmer@AgroConnect.COM  ",
        "password": "FarmerPassword123",
        "role": "farmer",
        "location": "Takoradi",
        "national_id": "GHA-998877665-1",
        "otp_code": code
    }
    reg_res = client.post("/api/auth/register", json=reg_payload)
    assert reg_res.status_code == 200
    assert reg_res.json()["user"]["email"] == "kwabena.farmer@agroconnect.com"

    # Login with lowercase and extra whitespace
    login_payload = {
        "email": "  kwabena.farmer@agroconnect.com  ",
        "password": "FarmerPassword123"
    }
    login_res = client.post("/api/auth/login", json=login_payload)
    assert login_res.status_code == 200
    assert "access_token" in login_res.json()

def test_login_descriptive_error_messages(client, test_users):
    # Test non-existent user email
    res_no_user = client.post("/api/auth/login", json={
        "email": "nonexistent.account99@gmail.com",
        "password": "anyPassword"
    })
    assert res_no_user.status_code == 401
    assert "No account found with email" in res_no_user.json()["detail"]

    # Test incorrect password for existing user
    res_bad_pwd = client.post("/api/auth/login", json={
        "email": test_users["buyer"].email,
        "password": "definitelyWrongPassword"
    })
    assert res_bad_pwd.status_code == 401
    assert "Incorrect password" in res_bad_pwd.json()["detail"]
