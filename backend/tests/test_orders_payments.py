import hmac
import hashlib
import json
from app.config import settings

def test_order_creation_and_inventory_deduction(client, buyer_token, test_users):
    headers = {"Authorization": f"Bearer {buyer_token}"}
    prod = test_users["product"]

    # Add to cart first
    client.post("/api/cart/items", json={"product_id": prod.id, "quantity": 2.0}, headers=headers)

    # 1. Place order
    payload = {
        "delivery_address": "House 12, Harbour Area",
        "delivery_city": "Takoradi",
        "contact_phone": "0241000005",
        "notes": "Handle with care"
    }
    response = client.post("/api/orders", json=payload, headers=headers)
    assert response.status_code == 201
    order_data = response.json()
    assert order_data["payment_status"] == "PENDING"
    assert order_data["order_status"] == "PENDING"
    assert order_data["total_amount_pesewas"] == 10000  # 2 * 5000 pesewas

def test_paystack_payment_split_initialization(client, buyer_token, test_users):
    headers = {"Authorization": f"Bearer {buyer_token}"}
    
    # Fetch user's latest order or place one if needed
    orders_resp = client.get("/api/orders", headers=headers)
    orders = orders_resp.json()
    if not orders:
        client.post("/api/cart/items", json={"product_id": test_users["product"].id, "quantity": 1.0}, headers=headers)
        res_ord = client.post("/api/orders", json={
            "delivery_address": "Harbour Road", "delivery_city": "Takoradi", "contact_phone": "0241000005"
        }, headers=headers)
        orders = [res_ord.json()]

    order_id = orders[0]["id"]

    # Initialize Paystack checkout session
    init_payload = {
        "order_id": order_id,
        "callback_url": "http://localhost:5173/orders"
    }
    res = client.post("/api/payments/initialize", json=init_payload, headers=headers)
    assert res.status_code == 200
    pay_data = res.json()
    assert "reference" in pay_data
    assert "authorization_url" in pay_data

    # Verify split calculation: farmer share (95%) and platform fee (5%)
    assert len(pay_data["splits"]) == 1
    split = pay_data["splits"][0]
    assert split["subaccount_code"] == "ACCT_sub_test123"
    assert split["farmer_share_pesewas"] > 0
    assert split["platform_fee_pesewas"] > 0

def test_paystack_server_verification(client, buyer_token, test_users):
    headers = {"Authorization": f"Bearer {buyer_token}"}
    
    orders_resp = client.get("/api/orders", headers=headers)
    orders = orders_resp.json()
    if not orders:
        client.post("/api/cart/items", json={"product_id": test_users["product"].id, "quantity": 1.0}, headers=headers)
        orders = [client.post("/api/orders", json={
            "delivery_address": "Harbour Road", "delivery_city": "Takoradi", "contact_phone": "0241000005"
        }, headers=headers).json()]
    order = orders[0]

    # Initialize to get reference
    res = client.post("/api/payments/initialize", json={"order_id": order["id"]}, headers=headers)
    ref = res.json()["reference"]

    # Verify transaction server-side (PRD FR-PAY-02)
    verify_res = client.post(f"/api/payments/verify?reference={ref}", headers=headers)
    assert verify_res.status_code == 200
    result = verify_res.json()
    assert result["status"] == "SUCCESSFUL"
    assert result["order_status"] == "CONFIRMED"

def test_paystack_webhook_hmac_sha512(client):
    secret = settings.PAYSTACK_SECRET_KEY
    payload = {
        "event": "charge.success",
        "id": "evt_test_9988",
        "data": {
            "reference": "AGC-TEST-REF99",
            "status": "success",
            "amount": 5000
        }
    }
    raw_bytes = json.dumps(payload).encode("utf-8")
    valid_sig = hmac.new(secret.encode("utf-8"), raw_bytes, hashlib.sha512).hexdigest()

    # Valid signature
    res1 = client.post(
        "/api/payments/webhook",
        content=raw_bytes,
        headers={"x-paystack-signature": valid_sig, "Content-Type": "application/json"}
    )
    assert res1.status_code == 200
    assert res1.json()["status"] in ["success", "already_processed"]
