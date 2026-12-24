def test_chatbot_greeting_guest(client, test_users):
    res = client.post("/api/chatbot/ask", json={"message": "Hello"})
    assert res.status_code == 200
    data = res.json()
    assert data["intent"] == "greeting"
    assert "AgroBot" in data["reply"]
    assert isinstance(data["suggestions"], list)
    assert len(data["suggestions"]) > 0


def test_chatbot_product_search(client, test_users):
    res = client.post("/api/chatbot/ask", json={"message": "Find plantain under 100"})
    assert res.status_code == 200
    data = res.json()
    assert data["intent"] == "product_search"
    assert len(data["products"]) >= 1
    assert any("Plantain" in p["name"] for p in data["products"])


def test_chatbot_recommendations(client, test_users):
    res = client.post("/api/chatbot/ask", json={"message": "Recommend produce for me"})
    assert res.status_code == 200
    data = res.json()
    assert data["intent"] == "recommendations"
    assert len(data["products"]) >= 1


def test_chatbot_paystack_info(client, test_users):
    res = client.post("/api/chatbot/ask", json={"message": "How does Paystack escrow work?"})
    assert res.status_code == 200
    data = res.json()
    assert data["intent"] == "payments_info"
    assert "Paystack" in data["reply"]


def test_chatbot_order_tracking_guest_vs_buyer(client, buyer_token, test_users):
    guest_res = client.post("/api/chatbot/ask", json={"message": "Track my order"})
    assert guest_res.status_code == 200
    assert guest_res.json()["intent"] == "order_tracking_auth_required"

    buyer_res = client.post(
        "/api/chatbot/ask",
        json={"message": "Track my order"},
        headers={"Authorization": f"Bearer {buyer_token}"},
    )
    assert buyer_res.status_code == 200
    assert buyer_res.json()["intent"] in ["order_tracking", "order_tracking_empty"]
