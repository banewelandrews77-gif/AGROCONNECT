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

