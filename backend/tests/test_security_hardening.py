import io
import json
from app.models import OTPVerification, User
from app.services.auth import create_access_token, get_password_hash
from app.services.security import security_state


def test_admin_cannot_change_any_user_role(client, admin_token, test_users, db_session):
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    checks = [
        (test_users["buyer"], "farmer"),
        (test_users["buyer"], "transporter"),
        (test_users["buyer"], "admin"),
        (test_users["farmer_user"], "buyer"),
        (test_users["farmer_user"], "transporter"),
        (test_users["agent"], "buyer"),
        (test_users["agent"], "farmer"),
    ]
    for target, attempted_role in checks:
        original_role = target.role
        r1 = client.put(
            f"/api/admin/users/{target.id}",
            json={"role": attempted_role},
            headers=admin_headers,
        )
        assert r1.status_code == 403

        r2 = client.put(
            f"/api/admin/users/{target.id}/role?role={attempted_role}",
            headers=admin_headers,
        )
        assert r2.status_code == 403

        db_session.refresh(target)
        assert target.role == original_role


def test_forged_paystack_webhook_rejected(client):
    payload = {
        "event": "charge.success",
        "id": "evt_forged_123",
        "data": {"reference": "AGC-FORGED-01", "status": "success", "amount": 5000},
    }
    res = client.post(
        "/api/payments/webhook",
        content=json.dumps(payload).encode("utf-8"),
        headers={"x-paystack-signature": "deadbeef_invalid_sig", "Content-Type": "application/json"},
    )
    assert res.status_code == 401
    assert "signature" in res.json()["detail"].lower()


def test_idor_protections_on_orders_payments_and_messages(
    client, db_session, buyer_token, farmer_token, agent_token, test_users
):
    buyer_headers = {"Authorization": f"Bearer {buyer_token}"}
    farmer_headers = {"Authorization": f"Bearer {farmer_token}"}
    agent_headers = {"Authorization": f"Bearer {agent_token}"}

    # Create a second unrelated buyer & farmer
    other_buyer = User(
        email="other.buyer@agroconnect.com",
        hashed_password=get_password_hash("OtherPass123!"),
        full_name="Other Buyer",
        role="buyer",
        is_active=True,
    )
    db_session.add(other_buyer)
    db_session.commit()
    db_session.refresh(other_buyer)
    other_buyer_headers = {
        "Authorization": f"Bearer {create_access_token({'sub': other_buyer.email, 'user_id': other_buyer.id, 'role': 'buyer'})}"
    }

    # Buyer creates order & payment
    client.delete("/api/cart", headers=buyer_headers)
    assert client.post(
        "/api/cart/items",
        json={"product_id": test_users["product"].id, "quantity": 1.0},
        headers=buyer_headers,
    ).status_code == 200
    order = client.post(
        "/api/orders",
        json={"delivery_address": "Secret Addr 1", "delivery_city": "Accra", "contact_phone": "0240001111"},
        headers=buyer_headers,
    ).json()
    init_pay = client.post(
        "/api/payments/initialize",
        json={"order_id": order["id"]},
        headers=buyer_headers,
    ).json()

    # Unrelated buyer & unassigned transporter cannot view order
    assert client.get(f"/api/orders/{order['id']}", headers=other_buyer_headers).status_code == 403
    assert client.get(f"/api/orders/{order['id']}", headers=agent_headers).status_code == 403

    # Unrelated buyer cannot verify someone else's payment
    assert client.post(
        f"/api/payments/verify?reference={init_pay['reference']}",
        headers=other_buyer_headers,
    ).status_code == 403

    # Unassigned transporter cannot tamper with order status
    assert client.put(
        f"/api/orders/{order['id']}/status",
        json={"order_status": "DELIVERED"},
        headers=agent_headers,
    ).status_code == 403

    # Farmer can view order containing their product, cannot set invalid status
    assert client.get(f"/api/orders/{order['id']}", headers=farmer_headers).status_code == 200
    assert client.put(
        f"/api/orders/{order['id']}/status",
        json={"order_status": "HACKED_STATE"},
        headers=farmer_headers,
    ).status_code == 400

    # Private conversation IDOR blocked
    conv = client.post(
        "/api/conversations",
        json={"farmer_id": test_users["farmer"].id},
        headers=buyer_headers,
    ).json()
    assert client.get(f"/api/conversations/{conv['id']}/messages", headers=other_buyer_headers).status_code == 403
    assert client.post(
        f"/api/conversations/{conv['id']}/messages",
        json={"text": "Scam hijack"},
        headers=other_buyer_headers,
    ).status_code == 403
    assert client.get(f"/api/conversations/{conv['id']}/messages", headers=farmer_headers).status_code == 200


def test_weak_password_and_logout_token_revocation(client, db_session):
    security_state.reset()
    email = "weak.pwd@agroconnect.com"
    client.post("/api/auth/send-otp", json={"identifier": email, "purpose": "registration"})
    code = (
        db_session.query(OTPVerification)
        .filter(OTPVerification.identifier == email)
        .order_by(OTPVerification.id.desc())
        .first()
        .otp_code
    )

    # Weak password rejected
    bad_reg = client.post(
        "/api/auth/register",
        json={"full_name": "Weak User", "email": email, "password": "123", "role": "buyer", "otp_code": code},
    )
    assert bad_reg.status_code == 400

    # Strong password succeeds, then logout revokes token immediately
    ok_reg = client.post(
        "/api/auth/register",
        json={"full_name": "Strong User", "email": email, "password": "StrongPass2026!", "role": "buyer", "otp_code": code},
    )
    assert ok_reg.status_code == 200
    tok = ok_reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {tok}"}

    assert client.get("/api/auth/me", headers=headers).status_code == 200
    assert client.post("/api/auth/logout", headers=headers).status_code == 200
    assert client.get("/api/auth/me", headers=headers).status_code == 401


def test_login_brute_force_lockout(client, test_users):
    security_state.reset()
    email = test_users["buyer"].email
    statuses = []
    for _ in range(6):
        res = client.post("/api/auth/login", json={"email": email, "password": "WrongPassword999!"})
        statuses.append(res.status_code)
    assert 429 in statuses
    security_state.reset()


def test_malicious_upload_blocked_and_security_headers_present(client):
    # Spoofed SVG/XSS payload masquerading as .jpg must be rejected
    fake_svg = io.BytesIO(b"<svg onload='alert(1)'></svg>")
    res_svg = client.post(
        "/api/products/upload-image",
        files={"file": ("evil.svg", fake_svg, "image/svg+xml")},
    )
    assert res_svg.status_code == 400

    res_spoof = client.post(
        "/api/products/upload-image",
        files={"file": ("spoof.jpg", io.BytesIO(b"<html><script>alert(1)</script></html>"), "image/jpeg")},
    )
    assert res_spoof.status_code == 400

    # Security headers exist on responses
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.headers.get("x-content-type-options") == "nosniff"
    assert health.headers.get("x-frame-options") == "DENY"
    assert health.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert health.headers.get("content-security-policy") is not None
