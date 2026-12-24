from app.models import Product, User, Farmer
from app.services.live_manager import verify_stream_token


def test_live_stream_full_lifecycle_and_purchase_handoff(
    client, farmer_token, buyer_token, admin_token, test_users, db_session
):
    farmer_headers = {"Authorization": f"Bearer {farmer_token}"}
    buyer_headers = {"Authorization": f"Bearer {buyer_token}"}
    approved_product = test_users["product"]

    # Buyer cannot create a live session
    buyer_create = client.post("/api/live/streams", json={"title": "Illegal Buyer Stream"}, headers=buyer_headers)
    assert buyer_create.status_code == 403

    # 1. Farmer creates live session (LS-FR-001)
    create_res = client.post(
        "/api/live/streams",
        json={
            "title": "Fresh Western Region Plantain Harvest",
            "description": "Live farm tour showing freshly harvested plantain bunches",
            "product_ids": [approved_product.id],
        },
        headers=farmer_headers,
    )
    assert create_res.status_code == 201
    stream = create_res.json()
    stream_id = stream["id"]
    assert stream["status"] == "CREATED"
    assert len(stream["attached_products"]) == 1
    assert stream["attached_products"][0]["id"] == approved_product.id

    # 2. Farmer starts broadcast -> short-lived host token issued (LS-FR-002, LS-FR-003)
    start_res = client.post(f"/api/live/streams/{stream_id}/start", headers=farmer_headers)
    assert start_res.status_code == 200
    host_cred = start_res.json()
    assert host_cred["role"] == "host"
    assert host_cred["can_publish"] is True
    assert host_cred["token"]

    # Server secret never exposed; token validates cleanly
    verified_host = verify_stream_token(host_cred["token"], expected_stream_id=stream_id)
    assert verified_host is not None
    assert verified_host["role"] == "host"

    # Invalid / tampered tokens rejected
    assert verify_stream_token(host_cred["token"] + "tamper", expected_stream_id=stream_id) is None
    assert verify_stream_token(host_cred["token"], expected_stream_id=stream_id + 999) is None

    # 3. Buyer discovers LIVE streams (LS-FR-005) and receives in-app + email live notification
    disc_res = client.get("/api/live/streams")
    assert disc_res.status_code == 200
    assert any(s["id"] == stream_id and s["status"] == "LIVE" for s in disc_res.json())

    buyer_notifs = client.get("/api/notifications", headers=buyer_headers)
    assert buyer_notifs.status_code == 200
    live_notifs = [
        n for n in buyer_notifs.json()
        if n["link"] == f"/live?stream={stream_id}" and not n["is_read"]
    ]
    assert len(live_notifs) >= 1
    assert "LIVE" in live_notifs[0]["title"]

    # Mark notification read
    mark_res = client.put(f"/api/notifications/{live_notifs[0]['id']}/read", headers=buyer_headers)
    assert mark_res.status_code == 200
    assert mark_res.json()["is_read"] is True

    # Buyer also received live broadcast email alert with full clickable redirect link
    buyer_emails = client.get("/api/emails/inbox?box=inbox", headers=buyer_headers)
    assert buyer_emails.status_code == 200
    live_emails = [
        e for e in buyer_emails.json()
        if e["category"] == "LIVE_ALERT" and stream["title"] in e["subject"]
    ]
    assert len(live_emails) >= 1
    assert f"/live?stream={stream_id}" in live_emails[0]["body_text"]
    assert "http" in live_emails[0]["body_text"]

    # 4. Buyer joins as audience-only viewer (LS-FR-004)
    join_res = client.post(f"/api/live/streams/{stream_id}/join", headers=buyer_headers)
    assert join_res.status_code == 200
    audience_cred = join_res.json()
    assert audience_cred["role"] == "audience"
    assert audience_cred["can_publish"] is False

    # 5. Live comments (LS-FR-006)
    cmt_res = client.post(
        f"/api/live/streams/{stream_id}/comments",
        json={"text": "How fresh are these plantains and can you deliver to Accra?"},
        headers=buyer_headers,
    )
    assert cmt_res.status_code == 201
    assert cmt_res.json()["moderation_status"] == "VISIBLE"

    list_cmts = client.get(f"/api/live/streams/{stream_id}/comments", headers=buyer_headers)
    assert list_cmts.status_code == 200
    assert any("plantains" in c["text"] for c in list_cmts.json())

    # 6. Purchase handoff: buyer adds advertised attached product to cart (LS-FR-008, LS-FR-009)
    stream_detail = client.get(f"/api/live/streams/{stream_id}").json()
    advertised_id = stream_detail["attached_products"][0]["id"]
    cart_res = client.post(
        "/api/cart/items",
        json={"product_id": advertised_id, "quantity": 1.0},
        headers=buyer_headers,
    )
    assert cart_res.status_code == 200
    assert client.delete("/api/cart", headers=buyer_headers).status_code == 200

    # 7. Farmer ends stream cleanly (LS-FR-011)
    end_res = client.post(f"/api/live/streams/{stream_id}/end", headers=farmer_headers)
    assert end_res.status_code == 200
    assert end_res.json()["status"] == "ENDED"
    assert end_res.json()["ended_at"] is not None

    # 8. Farmer stream history (LS-FR-014)
    hist_res = client.get("/api/farmers/me/live/streams", headers=farmer_headers)
    assert hist_res.status_code == 200
    assert any(s["id"] == stream_id for s in hist_res.json())


def test_live_product_attachment_restrictions_and_moderation(
    client, farmer_token, buyer_token, admin_token, test_users, db_session
):
    farmer_headers = {"Authorization": f"Bearer {farmer_token}"}
    buyer_headers = {"Authorization": f"Bearer {buyer_token}"}
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # Create unapproved pending product for same farmer
    pending_prod = Product(
        farmer_id=test_users["farmer"].id,
        name="Unapproved Chilli",
        category="Spices",
        description="Pending item",
        price_pesewas=1500,
        unit="basket",
        quantity=10.0,
        location="Takoradi",
        availability_status="available",
        approval_status="PENDING",
    )
    db_session.add(pending_prod)
    db_session.commit()
    db_session.refresh(pending_prod)

    stream = client.post(
        "/api/live/streams",
        json={"title": "Moderation Test Live Session"},
        headers=farmer_headers,
    ).json()
    stream_id = stream["id"]

    # Cannot attach unapproved product
    bad_attach = client.post(
        f"/api/live/streams/{stream_id}/products",
        json={"product_id": pending_prod.id},
        headers=farmer_headers,
    )
    assert bad_attach.status_code == 400

    # Start stream and post a comment
    client.post(f"/api/live/streams/{stream_id}/start", headers=farmer_headers)
    import time
    time.sleep(0.85)  # avoid 0.8s flood guard from prior test using same buyer
    comment = client.post(
        f"/api/live/streams/{stream_id}/comments",
        json={"text": "Spam external payment link"},
        headers=buyer_headers,
    ).json()

    # Viewer reports comment & stream (LS-FR-012)
    rep_res = client.post(
        f"/api/live/streams/{stream_id}/reports",
        json={"comment_id": comment["id"], "reason": "Off-platform payment solicitation"},
        headers=buyer_headers,
    )
    assert rep_res.status_code == 201
    report_id = rep_res.json()["id"]

    # Admin resolves report: hide comment + end stream + suspend farmer (LS-FR-013)
    mod_res = client.put(
        f"/api/admin/live/reports/{report_id}",
        json={
            "status": "RESOLVED",
            "resolution_notes": "Terminated for off-platform solicitation",
            "hide_comment": True,
            "end_stream": True,
            "suspend_farmer": True,
        },
        headers=admin_headers,
    )
    assert mod_res.status_code == 200
    assert mod_res.json()["status"] == "RESOLVED"

    # Verify stream is TERMINATED and hidden comment is excluded from public view
    stream_after = client.get(f"/api/live/streams/{stream_id}").json()
    assert stream_after["status"] == "TERMINATED"

    public_comments = client.get(f"/api/live/streams/{stream_id}/comments").json()
    assert all(c["id"] != comment["id"] for c in public_comments)

    # Suspended farmer cannot create another stream
    blocked = client.post(
        "/api/live/streams",
        json={"title": "Attempt While Suspended"},
        headers=farmer_headers,
    )
    assert blocked.status_code == 403

    # Admin lifts suspension so farmer fixture remains usable
    restore = client.put(
        f"/api/admin/farmers/{test_users['farmer'].id}/live-suspension?suspended=false",
        headers=admin_headers,
    )
    assert restore.status_code == 200
    assert restore.json()["is_live_suspended"] is False


def test_websocket_multi_tab_signaling_and_media_status(client, farmer_token, buyer_token):
    farmer_headers = {"Authorization": f"Bearer {farmer_token}"}
    buyer_headers = {"Authorization": f"Bearer {buyer_token}"}

    stream = client.post(
        "/api/live/streams",
        json={"title": "WebRTC Signaling Verification"},
        headers=farmer_headers,
    ).json()
    stream_id = stream["id"]

    host_cred = client.post(f"/api/live/streams/{stream_id}/start", headers=farmer_headers).json()
    buyer_cred = client.post(f"/api/live/streams/{stream_id}/join", headers=buyer_headers).json()

    # Host and viewer connect via WebSocket using server-issued stream tokens
    with client.websocket_connect(f"/api/live/ws/{stream_id}?stream_token={host_cred['token']}") as host_ws:
        welcome_host = host_ws.receive_json()
        assert welcome_host["type"] == "welcome"
        assert welcome_host["role"] == "host"
        host_conn_id = welcome_host["conn_id"]

        # Consume initial viewer_count and host_online broadcasts
        _ = host_ws.receive_json()
        _ = host_ws.receive_json()

        host_ws.send_json({"type": "host_media_status", "has_video": True, "has_audio": True})
        media_msg = host_ws.receive_json()
        assert media_msg["type"] == "host_media_status"
        assert media_msg["has_video"] is True
        assert media_msg["has_audio"] is True

        with client.websocket_connect(f"/api/live/ws/{stream_id}?stream_token={buyer_cred['token']}") as buyer_ws:
            welcome_buyer = buyer_ws.receive_json()
            assert welcome_buyer["type"] == "welcome"
            assert welcome_buyer["role"] == "audience"
            assert welcome_buyer["host_has_video"] is True
            assert welcome_buyer["host_has_audio"] is True
            buyer_conn_id = welcome_buyer["conn_id"]

            # Host receives viewer_ready with viewer_conn_id (after viewer_count)
            msg1 = host_ws.receive_json()
            msg2 = host_ws.receive_json()
            msgs = [msg1, msg2]
            ready = next(m for m in msgs if m["type"] == "viewer_ready")
            assert ready["viewer_conn_id"] == buyer_conn_id

            # Host sends WebRTC offer targeted to buyer_conn_id
            host_ws.send_json({
                "type": "webrtc_offer",
                "target_conn_id": buyer_conn_id,
                "sdp": {"type": "offer", "sdp": "v=0-fake-offer"},
            })
            _ = buyer_ws.receive_json()  # viewer_count
            offer_msg = buyer_ws.receive_json()
            assert offer_msg["type"] == "webrtc_offer"
            assert offer_msg["from_conn_id"] == host_conn_id

    client.post(f"/api/live/streams/{stream_id}/end", headers=farmer_headers)

