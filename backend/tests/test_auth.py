def test_register_new_user(client):
    payload = {
        "full_name": "Kweku Baah",
        "email": "kweku.baah@agroconnect.com",
        "password": "securePassword123",
        "role": "farmer",
        "location": "Takoradi"
    }
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["email"] == "kweku.baah@agroconnect.com"
    assert data["user"]["role"] == "farmer"

def test_register_duplicate_email(client):
    payload = {
        "full_name": "Duplicate User",
        "email": "kweku.baah@agroconnect.com",
        "password": "securePassword123",
        "role": "buyer"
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

def test_public_admin_registration_forbidden(client):
    payload = {
        "full_name": "Intruder User",
        "email": "intruder@agroconnect.com",
        "password": "hackerPassword123",
        "role": "admin",
        "location": "Takoradi"
    }
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 403
    assert "Administrator" in response.json()["detail"]

def test_login_case_insensitive_and_whitespace_tolerant(client):
    # Register with mixed case and leading/trailing spaces
    reg_payload = {
        "full_name": "Kwabena CaseTest",
        "email": "  Kwabena.Farmer@AgroConnect.COM  ",
        "password": "FarmerPassword123",
        "role": "farmer",
        "location": "Takoradi"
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

