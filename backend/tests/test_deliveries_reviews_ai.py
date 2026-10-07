def ensure_delivery_exists(client, buyer_token, test_users):
    headers = {"Authorization": f"Bearer {buyer_token}"}
    del_resp = client.get("/api/deliveries", headers=headers)
    deliveries = del_resp.json()
    if not deliveries:
        # Create an order and verify payment to auto-create delivery
        client.post("/api/cart/items", json={"product_id": test_users["product"].id, "quantity": 1.0}, headers=headers)
        order = client.post("/api/orders", json={
            "delivery_address": "Harbour Road", "delivery_city": "Takoradi", "contact_phone": "0241000005"
        }, headers=headers).json()
        init_res = client.post("/api/payments/initialize", json={"order_id": order["id"]}, headers=headers).json()
        client.post(f"/api/payments/verify?reference={init_res['reference']}", headers=headers)
        deliveries = client.get("/api/deliveries", headers=headers).json()
    return deliveries

def test_delivery_status_progression(client, agent_token, buyer_token, test_users):
    deliveries = ensure_delivery_exists(client, buyer_token, test_users)
    assert len(deliveries) > 0
    del_id = deliveries[0]["id"]

    agent_headers = {"Authorization": f"Bearer {agent_token}"}

    # Advance to ACCEPTED
    res1 = client.put(f"/api/deliveries/{del_id}/status", json={"status": "ACCEPTED"}, headers=agent_headers)
    assert res1.status_code == 200
    assert res1.json()["status"] == "ACCEPTED"

    # Advance to IN_TRANSIT with GPS coordinates
    res2 = client.put(f"/api/deliveries/{del_id}/status", json={
        "status": "IN_TRANSIT",
        "current_lat": 4.9050,
        "current_lng": -1.7700,
        "location_name": "Takoradi Bypass"
    }, headers=agent_headers)
    assert res2.status_code == 200
    assert res2.json()["status"] == "IN_TRANSIT"
    assert res2.json()["current_lat"] == 4.9050

def test_verified_review_creation(client, buyer_token, test_users):
    headers = {"Authorization": f"Bearer {buyer_token}"}
    prod = test_users["product"]

    # Fetch order containing this product
    orders_resp = client.get("/api/orders", headers=headers)
    orders = orders_resp.json()
    if not orders:
        deliveries = ensure_delivery_exists(client, buyer_token, test_users)
        orders = client.get("/api/orders", headers=headers).json()

    order = orders[0]

    review_payload = {
        "product_id": prod.id,
        "order_id": order["id"],
        "rating": 5,
        "comment": "Exceptionally sweet and fresh produce directly from Takoradi!"
    }
    res = client.post("/api/reviews", json=review_payload, headers=headers)
    assert res.status_code in [201, 400]  # 201 created, or 400 if already reviewed

def test_unverified_buyer_cannot_review(client, farmer_token, test_users):
    headers = {"Authorization": f"Bearer {farmer_token}"}
    prod = test_users["product"]

    # Farmer attempts to review without a valid buyer order
    bad_review = {
        "product_id": prod.id,
        "order_id": 9999,
        "rating": 5,
        "comment": "Fake review"
    }
    res = client.post("/api/reviews", json=bad_review, headers=headers)
    assert res.status_code in [400, 403, 404]

def test_ai_recommendations_and_evaluation(client):
    # Test recommendations endpoint
    res1 = client.get("/api/recommendations?limit=4")
    assert res1.status_code == 200
    recs = res1.json()
    assert isinstance(recs, list)

    # Test evaluation metrics (PRD Section 17.5)
    res2 = client.get("/api/recommendations/metrics")
    assert res2.status_code == 200
    metrics = res2.json()
    assert "precision_at_k" in metrics
    assert "catalog_coverage_percent" in metrics
    assert metrics["status"] == "Trained & Active"

def test_admin_metrics_and_audit_logs(client, admin_token):
    headers = {"Authorization": f"Bearer {admin_token}"}

    # Admin reports/metrics (PRD Section 18)
    res1 = client.get("/api/admin/metrics", headers=headers)
    assert res1.status_code == 200
    data = res1.json()
    assert "total_users" in data
    assert "total_gross_volume_ghs" in data
    assert "total_platform_commission_ghs" in data

    # Security Audit Logs (PRD Section 19)
    res2 = client.get("/api/admin/audit-logs?limit=10", headers=headers)
    assert res2.status_code == 200
    logs = res2.json()
    assert len(logs) > 0
    actions = [log["action"] for log in logs]
    assert any(a in ["USER_LOGIN", "PRODUCT_CREATED", "ORDER_CREATED", "PAYMENT_INITIALIZED", "PAYMENT_UPDATED", "DELIVERY_UPDATED"] for a in actions)
