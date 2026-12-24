import pytest


def test_only_buyer_and_admin_can_purchase(
    client, buyer_token, admin_token, farmer_token, agent_token, test_users
):
    product_id = test_users["product"].id

    # Farmers and transporters are forbidden from cart, order creation, and payments
    for forbidden_role, token in [("farmer", farmer_token), ("delivery_agent", agent_token)]:
        headers = {"Authorization": f"Bearer {token}"}

        cart_get = client.get("/api/cart", headers=headers)
        assert cart_get.status_code == 403, f"{forbidden_role} GET /cart should return 403"

        cart_add = client.post(
            "/api/cart/items",
            json={"product_id": product_id, "quantity": 1.0},
            headers=headers,
        )
        assert cart_add.status_code == 403, f"{forbidden_role} POST /cart/items should return 403"

        order_create = client.post(
            "/api/orders",
            json={
                "delivery_address": "Blocked Address",
                "delivery_city": "Accra",
                "contact_phone": "0240000000",
            },
            headers=headers,
        )
        assert order_create.status_code == 403, f"{forbidden_role} POST /orders should return 403"

        pay_init = client.post(
            "/api/payments/initialize",
            json={"order_id": 1},
            headers=headers,
        )
        assert pay_init.status_code == 403, f"{forbidden_role} POST /payments/initialize should return 403"

        pay_verify = client.post(
            "/api/payments/verify?reference=AGRO-BLOCKED",
            headers=headers,
        )
        assert pay_verify.status_code == 403, f"{forbidden_role} POST /payments/verify should return 403"

    # Admin IS permitted to purchase
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    assert client.post(
        "/api/cart/items",
        json={"product_id": product_id, "quantity": 1.0},
        headers=admin_headers,
    ).status_code == 200
    admin_order = client.post(
        "/api/orders",
        json={
            "delivery_address": "Admin Ministry Ave",
            "delivery_city": "Accra",
            "contact_phone": "0241112222",
        },
        headers=admin_headers,
    )
    assert admin_order.status_code == 201


def test_payment_notifies_transporter_email_and_app_and_exposes_contacts(
    client, db_session, buyer_token, agent_token, test_users
):
    from app.models.settings_email import EmailMessage
    from app.models.notification import Notification

    buyer_headers = {"Authorization": f"Bearer {buyer_token}"}
    agent_headers = {"Authorization": f"Bearer {agent_token}"}
    product = test_users["product"]
    agent = test_users["agent"]

    # Ensure farmer and agent have phone numbers to verify decryption & exposure
    product.farmer.phone = "0247778888"
    product.farmer.location = "Takoradi Market Circle"
    db_session.commit()

    # Clear buyer cart, add product, create order, initialize and verify payment
    client.delete("/api/cart", headers=buyer_headers)
    add_res = client.post(
        "/api/cart/items",
        json={"product_id": product.id, "quantity": 2.0},
        headers=buyer_headers,
    )
    assert add_res.status_code == 200

    order_res = client.post(
        "/api/orders",
        json={
            "delivery_address": "14 Harbour View Street",
            "delivery_city": "Takoradi",
            "contact_phone": "0245556666",
        },
        headers=buyer_headers,
    )
    assert order_res.status_code == 201
    order_data = order_res.json()
    order_number = order_data["order_number"]

    init_res = client.post(
        "/api/payments/initialize",
        json={"order_id": order_data["id"]},
        headers=buyer_headers,
    )
    assert init_res.status_code == 200
    reference = init_res.json()["reference"]

    # Before payment is completed, no dispatch request notification should exist for this order
    pre_pay_notifs = (
        db_session.query(Notification)
        .filter(Notification.user_id == agent.id)
        .all()
    )
    assert not any(order_number in n.message for n in pre_pay_notifs)

    verify_res = client.post(
        f"/api/payments/verify?reference={reference}",
        headers=buyer_headers,
    )
    assert verify_res.status_code == 200
    assert verify_res.json()["status"] == "SUCCESSFUL"

    # 1. Verify Transporter received an in-app notification mentioning order & contacts
    agent_notifs = (
        db_session.query(Notification)
        .filter(Notification.user_id == agent.id)
        .order_by(Notification.id.desc())
        .all()
    )
    matching_notifs = [n for n in agent_notifs if order_number in n.title or order_number in n.message]
    assert len(matching_notifs) >= 1
    assert "0247778888" in matching_notifs[0].message
    assert "0245556666" in matching_notifs[0].message

    notif_api = client.get("/api/notifications", headers=agent_headers)
    assert notif_api.status_code == 200
    assert any(order_number in n["message"] for n in notif_api.json())

    # 2. Verify Transporter received an EmailMessage with Farmer & Buyer contact details
    agent_emails = (
        db_session.query(EmailMessage)
        .filter(EmailMessage.recipient_user_id == agent.id, EmailMessage.category == "DELIVERY")
        .order_by(EmailMessage.id.desc())
        .all()
    )
    matching_emails = [e for e in agent_emails if order_number in e.subject or order_number in e.body_text]
    assert len(matching_emails) >= 1
    email_body = matching_emails[0].body_text
    assert "FARMER CONTACT" in email_body
    assert "BUYER CONTACT" in email_body
    assert "0247778888" in email_body
    assert "0245556666" in email_body
    assert "14 Harbour View Street" in email_body

    # 3. Verify GET /api/deliveries as transporter exposes farmer & buyer contacts cleanly (plaintext)
    deliv_res = client.get("/api/deliveries", headers=agent_headers)
    assert deliv_res.status_code == 200
    matching_deliveries = [d for d in deliv_res.json() if d["order_id"] == order_data["id"]]
    assert len(matching_deliveries) == 1
    deliv = matching_deliveries[0]
    assert deliv["order_number"] == order_number
    assert deliv["buyer_name"] == "Test Buyer"
    assert deliv["buyer_phone"] == "0245556666"
    assert deliv["farmer_phone"] == "0247778888"
    assert "14 Harbour View Street" in deliv["delivery_location"]
    assert "enc:" not in deliv["delivery_location"]
    assert len(deliv["farmer_contacts"]) == 1
    assert deliv["farmer_contacts"][0]["phone"] == "0247778888"

    # 4. Unauthenticated guest mode hides private phone numbers
    guest_res = client.get("/api/deliveries")
    assert guest_res.status_code == 200
    guest_matching = [d for d in guest_res.json() if d["order_id"] == order_data["id"]]
    if guest_matching:
        assert guest_matching[0]["buyer_phone"] is None
        assert guest_matching[0]["farmer_phone"] is None
        assert guest_matching[0]["farmer_contacts"] == []

    # 5. Notification asks to accept or decline and deep-links to delivery_id
    assert "accept to deliver" in matching_notifs[0].message.lower()
    assert "accept or decline" in matching_notifs[0].message.lower()
    assert matching_notifs[0].link == f"/deliveries?delivery_id={deliv['id']}"


def test_transporter_accept_and_decline_after_payment(
    client, db_session, buyer_token, agent_token, admin_token, test_users
):
    from app.models.notification import Notification
    from app.models.user import User
    from app.services.auth import create_access_token, get_password_hash

    buyer_headers = {"Authorization": f"Bearer {buyer_token}"}
    agent1_headers = {"Authorization": f"Bearer {agent_token}"}
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    product = test_users["product"]
    agent1 = test_users["agent"]
    buyer = test_users["buyer"]

    # Add a second active transporter so multi-transporter decline & handoff can be tested
    agent2 = User(
        email="second.driver@agroconnect.com",
        hashed_password=get_password_hash("TestPass123!"),
        full_name="Second Driver",
        role="delivery_agent",
        location="Accra",
        phone_number="0249990001",
        is_active=True,
    )
    db_session.add(agent2)
    db_session.commit()
    db_session.refresh(agent2)
    agent2_token = create_access_token(
        {"sub": agent2.email, "user_id": agent2.id, "role": agent2.role}
    )
    agent2_headers = {"Authorization": f"Bearer {agent2_token}"}

    # Helper to create & pay for an order
    def _create_paid_delivery():
        client.delete("/api/cart", headers=buyer_headers)
        assert (
            client.post(
                "/api/cart/items",
                json={"product_id": product.id, "quantity": 1.0},
                headers=buyer_headers,
            ).status_code
            == 200
        )
        o_res = client.post(
            "/api/orders",
            json={
                "delivery_address": "18 Airport Residential",
                "delivery_city": "Takoradi",
                "contact_phone": "0243334444",
            },
            headers=buyer_headers,
        )
        assert o_res.status_code == 201
        order_obj = o_res.json()
        pay_init = client.post(
            "/api/payments/initialize",
            json={"order_id": order_obj["id"]},
            headers=buyer_headers,
        ).json()
        client.post(
            f"/api/payments/verify?reference={pay_init['reference']}",
            headers=buyer_headers,
        )
        delivs = client.get("/api/deliveries", headers=agent1_headers).json()
        return next(d for d in delivs if d["order_id"] == order_obj["id"]), order_obj

    deliv, order_obj = _create_paid_delivery()
    deliv_id = deliv["id"]
    order_number = order_obj["order_number"]

    # Both transporters received unread notifications asking to accept or decline
    for tok_headers in (agent1_headers, agent2_headers):
        notifs = client.get("/api/notifications", headers=tok_headers).json()
        match = next(n for n in notifs if order_number in n["message"])
        assert match["link"] == f"/deliveries?delivery_id={deliv_id}"
        assert match["is_read"] is False

    # Transporter 1 declines
    decline_res = client.post(
        f"/api/deliveries/{deliv_id}/respond",
        json={"decision": "DECLINE", "reason": "Truck under maintenance"},
        headers=agent1_headers,
    )
    assert decline_res.status_code == 200
    declined_body = decline_res.json()
    assert declined_body["my_response"] == "DECLINED"
    assert declined_body["declined_count"] == 1
    assert declined_body["status"] == "ASSIGNED"  # Remains available for second driver
    assert declined_body["delivery_agent_id"] is None

    # Transporter 2 accepts
    accept_res = client.post(
        f"/api/deliveries/{deliv_id}/respond",
        json={"decision": "ACCEPT"},
        headers=agent2_headers,
    )
    assert accept_res.status_code == 200
    accepted_body = accept_res.json()
    assert accepted_body["status"] == "ACCEPTED"
    assert accepted_body["my_response"] == "ACCEPTED"
    assert accepted_body["delivery_agent_id"] == agent2.id

    # Buyer receives notification that transporter accepted delivery
    buyer_notifs = client.get("/api/notifications", headers=buyer_headers).json()
    assert any(
        order_number in n["message"] and "Second Driver accepted" in n["message"]
        for n in buyer_notifs
    )

    # First driver cannot steal accepted delivery
    steal_res = client.post(
        f"/api/deliveries/{deliv_id}/respond",
        json={"decision": "ACCEPT"},
        headers=agent1_headers,
    )
    assert steal_res.status_code == 409

    # New paid order declined by ALL active transporters transitions to DECLINED and notifies admin
    deliv2, order_obj2 = _create_paid_delivery()
    deliv2_id = deliv2["id"]
    order_number2 = order_obj2["order_number"]

    assert (
        client.post(
            f"/api/deliveries/{deliv2_id}/respond",
            json={"decision": "DECLINE", "reason": "Out of zone"},
            headers=agent1_headers,
        ).json()["status"]
        == "ASSIGNED"
    )

    final_decline = client.post(
        f"/api/deliveries/{deliv2_id}/respond",
        json={"decision": "DECLINE", "reason": "Off duty"},
        headers=agent2_headers,
    )
    assert final_decline.status_code == 200
    assert final_decline.json()["status"] == "DECLINED"
    assert final_decline.json()["declined_count"] == 2

    admin_notifs = client.get("/api/notifications", headers=admin_headers).json()
    assert any(
        order_number2 in n["message"] and "declined" in n["message"].lower()
        for n in admin_notifs
    )
