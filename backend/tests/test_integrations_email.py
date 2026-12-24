from app.models.settings_email import PlatformSetting
from app.services.email_service import get_effective_paystack_config


def test_non_admin_blocked_from_integrations(client, buyer_token):
    headers = {"Authorization": f"Bearer {buyer_token}"}
    res = client.get("/api/admin/integrations", headers=headers)
    assert res.status_code == 403


def test_admin_paystack_and_email_integrations_persist_and_mask(client, admin_token, db_session):
    headers = {"Authorization": f"Bearer {admin_token}"}
    try:
        # Configure Paystack via admin API
        paystack_res = client.put(
            "/api/admin/integrations/paystack",
            headers=headers,
            json={
                "public_key": "pk_test_agroconnect_123456",
                "secret_key": "sk_test_agroconnect_supersecret999",
                "commission_percent": 7.5,
                "business_name": "AgroConnect Ghana Ltd",
                "settlement_bank": "GCB Bank",
                "account_number": "1234567890",
            },
        )
        assert paystack_res.status_code == 200
        pdata = paystack_res.json()
        assert pdata["paystack_configured"] is True
        assert pdata["paystack_mode"] == "test"
        assert pdata["paystack_public_key"] == "pk_test_agroconnect_123456"
        assert "sk_test_agroconnect_supersecret999" not in pdata["paystack_secret_key_masked"]
        assert pdata["paystack_secret_key_masked"].endswith("t999")
        assert pdata["platform_commission_percent"] == 7.5

        # Verify effective Paystack runtime configuration reads DB setting
        effective = get_effective_paystack_config(db_session)
        assert effective["secret_key"] == "sk_test_agroconnect_supersecret999"
        assert effective["commission_percent"] == 7.5

        # Configure Email SMTP + IMAP
        email_res = client.put(
            "/api/admin/integrations/email",
            headers=headers,
            json={
                "smtp_host": "smtp.gmail.com",
                "smtp_port": 587,
                "smtp_user": "hello@agroconnect.gh",
                "smtp_password": "app-password-secret",
                "imap_host": "imap.gmail.com",
                "imap_port": 993,
                "from_email": "hello@agroconnect.gh",
                "from_name": "AgroConnect Support",
                "enabled": True,
            },
        )
        assert email_res.status_code == 200
        edata = email_res.json()
        assert edata["email_configured"] is True
        assert edata["smtp_host"] == "smtp.gmail.com"
        assert edata["smtp_password_configured"] is True
        assert edata["emails_from_name"] == "AgroConnect Support"

        # Admin test email dispatch (uses TESTING=true offline path & logs EmailMessage as SENT)
        test_res = client.post(
            "/api/admin/integrations/email/test",
            headers=headers,
            json={"recipient_email": "test.buyer@agroconnect.com"},
        )
        assert test_res.status_code == 200
        assert test_res.json()["status"] == "SENT"
    finally:
        # Reset integration test rows so subsequent test suites use clean baseline env
        db_session.query(PlatformSetting).delete()
        db_session.commit()


def test_user_email_send_receive_and_mark_read(client, buyer_token, farmer_token, test_users):
    buyer_headers = {"Authorization": f"Bearer {buyer_token}"}
    farmer_headers = {"Authorization": f"Bearer {farmer_token}"}

    # Buyer sends direct email to farmer
    send_res = client.post(
        "/api/emails/send",
        headers=buyer_headers,
        json={
            "recipient_email": test_users["farmer_user"].email,
            "subject": "Fresh Plantain Harvest Inquiry",
            "body": "Hello Green Valley Farms, when is your next harvest batch ready?",
        },
    )
    assert send_res.status_code == 200
    sent_email = send_res.json()
    assert sent_email["recipient_email"] == test_users["farmer_user"].email
    assert sent_email["status"] == "SENT"

    # Buyer sees it in Sent box
    sent_box = client.get("/api/emails/inbox?box=sent", headers=buyer_headers)
    assert sent_box.status_code == 200
    assert any(item["id"] == sent_email["id"] for item in sent_box.json())

    # Farmer sees it in Inbox as unread, then marks it read
    farmer_inbox = client.get("/api/emails/inbox?box=inbox", headers=farmer_headers)
    assert farmer_inbox.status_code == 200
    matched = [item for item in farmer_inbox.json() if item["id"] == sent_email["id"]]
    assert len(matched) == 1
    assert matched[0]["is_read"] is False

    read_res = client.put(f"/api/emails/{sent_email['id']}/read", headers=farmer_headers)
    assert read_res.status_code == 200
    assert read_res.json()["is_read"] is True


def test_direct_chat_message_dispatches_email_notification(client, buyer_token, farmer_token, test_users):
    buyer_headers = {"Authorization": f"Bearer {buyer_token}"}
    farmer_headers = {"Authorization": f"Bearer {farmer_token}"}

    conv_res = client.post(
        "/api/conversations",
        headers=buyer_headers,
        json={"farmer_id": test_users["farmer"].id},
    )
    assert conv_res.status_code == 200
    conv_id = conv_res.json()["id"]

    msg_res = client.post(
        f"/api/conversations/{conv_id}/messages",
        headers=buyer_headers,
        json={"text": "Can you reserve 10 bunches of plantain for Friday?"},
    )
    assert msg_res.status_code == 200

    farmer_inbox = client.get("/api/emails/inbox?box=inbox", headers=farmer_headers)
    assert farmer_inbox.status_code == 200
    assert any(
        item["category"] == "USER_MESSAGE" and "New message from" in item["subject"]
        for item in farmer_inbox.json()
    )


def test_smtp_fallback_587_to_465_and_gmail_normalization(db_session, monkeypatch):
    import smtplib
    from app.services import email_service

    email_service.set_setting_value(db_session, "smtp_host", "https://smtp.gmail.com:587/")
    email_service.set_setting_value(db_session, "smtp_port", "587")
    email_service.set_setting_value(db_session, "smtp_user", "owner@gmail.com")
    email_service.set_setting_value(db_session, "smtp_password", "abcd efgh ijkl mnop", is_secret=True)
    email_service.set_setting_value(db_session, "email_enabled", "true")
    db_session.commit()

    try:
        cfg = email_service.get_effective_email_config(db_session)
        assert cfg["smtp_host"] == "smtp.gmail.com"
        assert cfg["smtp_password"] == "abcdefghijklmnop"

        attempts = []

        def fake_attempt(host, port, smtp_user, smtp_password, from_email, clean_recipient, raw_message, use_ssl, timeout=20):
            attempts.append((port, use_ssl))
            if port == 587:
                raise smtplib.SMTPServerDisconnected("Connection unexpectedly closed")

        monkeypatch.setenv("TESTING", "false")
        monkeypatch.setattr(email_service, "_attempt_smtp_delivery", fake_attempt)

        result = email_service.send_email_message(
            db=db_session,
            recipient_email="buyer@example.com",
            subject="Fallback Test",
            body_text="Testing fallback from 587 to 465 SSL.",
            persist=False,
        )
        assert attempts == [(587, False), (465, True)]
        assert result["status"] == "SENT"
        assert result["smtp_delivered"] is True
    finally:
        monkeypatch.setenv("TESTING", "true")
        db_session.query(PlatformSetting).delete()
        db_session.commit()
