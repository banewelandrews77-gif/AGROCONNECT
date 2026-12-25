import email as py_email
from email.header import decode_header
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import parseaddr, make_msgid
import httpx
import imaplib
import logging
import os
import smtplib
import ssl
from typing import Dict, Any, Optional, List
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.config import settings
from app.models.settings_email import PlatformSetting, EmailMessage
from app.models.user import User
from app.services.crypto import encrypt_value, decrypt_value

logger = logging.getLogger("agroconnect.email")


def get_setting_value(db: Session, key: str, default: str = "") -> str:
    rec = db.query(PlatformSetting).filter(PlatformSetting.key == key).first()
    if not rec or rec.value_encrypted is None:
        return default
    if rec.is_secret:
        return decrypt_value(rec.value_encrypted) or default
    return rec.value_encrypted


def set_setting_value(
    db: Session,
    key: str,
    value: Optional[str],
    is_secret: bool = False,
    updated_by_id: Optional[int] = None,
):
    rec = db.query(PlatformSetting).filter(PlatformSetting.key == key).first()
    clean_val = "" if value is None else str(value).strip()
    stored_val = encrypt_value(clean_val) if (is_secret and clean_val) else clean_val

    if rec:
        rec.value_encrypted = stored_val
        rec.is_secret = is_secret
        rec.updated_by_id = updated_by_id
    else:
        db.add(
            PlatformSetting(
                key=key,
                value_encrypted=stored_val,
                is_secret=is_secret,
                updated_by_id=updated_by_id,
            )
        )


def mask_secret(val: str, visible_prefix: int = 7, visible_suffix: int = 4) -> str:
    if not val:
        return ""
    if len(val) <= visible_prefix + visible_suffix:
        return "*" * len(val)
    return f"{val[:visible_prefix]}{'*' * 6}{val[-visible_suffix:]}"


def get_effective_paystack_config(db: Optional[Session]) -> Dict[str, Any]:
    secret_key = settings.PAYSTACK_SECRET_KEY or os.getenv("PAYSTACK_SECRET_KEY", "")
    public_key = settings.PAYSTACK_PUBLIC_KEY or os.getenv("PAYSTACK_PUBLIC_KEY", "")
    commission = float(settings.PLATFORM_COMMISSION_PERCENT or 5.0)
    business_name = "AGROCONNECT Ghana Marketplace"
    settlement_bank = ""
    account_number = ""

    if db is not None:
        db_sec = get_setting_value(db, "paystack_secret_key", "")
        db_pub = get_setting_value(db, "paystack_public_key", "")
        db_comm = get_setting_value(db, "platform_commission_percent", "")
        db_biz = get_setting_value(db, "paystack_business_name", "")
        db_bank = get_setting_value(db, "paystack_settlement_bank", "")
        db_acc = get_setting_value(db, "paystack_account_number", "")

        if db_sec:
            secret_key = db_sec
        if db_pub:
            public_key = db_pub
        if db_comm:
            try:
                commission = float(db_comm)
            except ValueError:
                pass
        if db_biz:
            business_name = db_biz
        if db_bank:
            settlement_bank = db_bank
        if db_acc:
            account_number = db_acc

    is_configured = bool(secret_key and not secret_key.startswith("sk_test_placeholder"))
    mode = "sandbox"
    if is_configured:
        mode = "live" if secret_key.startswith("sk_live_") else "test"

    return {
        "secret_key": secret_key,
        "public_key": public_key,
        "commission_percent": commission,
        "business_name": business_name,
        "settlement_bank": settlement_bank,
        "account_number": account_number,
        "configured": is_configured,
        "mode": mode,
    }


def get_effective_email_config(db: Optional[Session]) -> Dict[str, Any]:
    smtp_host = getattr(settings, "SMTP_HOST", "") or os.getenv("SMTP_HOST", "")
    smtp_port = int(getattr(settings, "SMTP_PORT", 587) or os.getenv("SMTP_PORT", 587))
    smtp_user = getattr(settings, "SMTP_USER", "") or os.getenv("SMTP_USER", "")
    smtp_password = getattr(settings, "SMTP_PASSWORD", "") or os.getenv("SMTP_PASSWORD", "")
    imap_host = os.getenv("IMAP_HOST", "")
    imap_port = int(os.getenv("IMAP_PORT", "993"))
    from_email = getattr(settings, "EMAILS_FROM_EMAIL", "noreply@agroconnect.com") or "noreply@agroconnect.com"
    from_name = getattr(settings, "EMAILS_FROM_NAME", "AGROCONNECT") or "AGROCONNECT"
    enabled = True

    if db is not None:
        db_host = get_setting_value(db, "smtp_host", "")
        db_port = get_setting_value(db, "smtp_port", "")
        db_user = get_setting_value(db, "smtp_user", "")
        db_pass = get_setting_value(db, "smtp_password", "")
        db_imap_host = get_setting_value(db, "imap_host", "")
        db_imap_port = get_setting_value(db, "imap_port", "")
        db_from = get_setting_value(db, "emails_from_email", "")
        db_from_name = get_setting_value(db, "emails_from_name", "")
        db_enabled = get_setting_value(db, "email_enabled", "")

        if db_host:
            smtp_host = db_host
        if db_port:
            try:
                smtp_port = int(db_port)
            except ValueError:
                pass
        if db_user:
            smtp_user = db_user
        if db_pass:
            smtp_password = db_pass
        if db_imap_host:
            imap_host = db_imap_host
        if db_imap_port:
            try:
                imap_port = int(db_imap_port)
            except ValueError:
                pass
        if db_from:
            from_email = db_from
        if db_from_name:
            from_name = db_from_name
        if db_enabled != "":
            enabled = db_enabled.lower() in ("true", "1", "yes")

    # Clean host input in case protocol or port was accidentally pasted
    smtp_host = smtp_host.strip().replace("https://", "").replace("http://", "").replace("smtp://", "").strip("/")
    if ":" in smtp_host and smtp_host.rsplit(":", 1)[1].isdigit():
        smtp_host = smtp_host.rsplit(":", 1)[0].strip()

    # Strip spaces from 16-char Google App Passwords (e.g. "abcd efgh ijkl mnop")
    if "gmail" in smtp_host.lower() and " " in smtp_password and len(smtp_password.replace(" ", "")) == 16:
        smtp_password = smtp_password.replace(" ", "")

    # Auto-derive IMAP host for common providers if SMTP host is set and IMAP host omitted
    if not imap_host and smtp_host:
        if "gmail" in smtp_host.lower():
            imap_host = "imap.gmail.com"
        elif "office365" in smtp_host.lower() or "outlook" in smtp_host.lower():
            imap_host = "outlook.office365.com"
        elif smtp_host.startswith("smtp."):
            imap_host = "imap." + smtp_host[5:]

    if from_email == "noreply@agroconnect.com" and smtp_user and "@" in smtp_user:
        from_email = smtp_user

    has_http_api = bool((os.getenv("BREVO_API_KEY") or "").strip() or (os.getenv("RESEND_API_KEY") or "").strip())
    configured = bool((smtp_host and smtp_user and smtp_password) or has_http_api)
    return {
        "smtp_host": smtp_host,
        "smtp_port": smtp_port,
        "smtp_user": smtp_user,
        "smtp_password": smtp_password,
        "imap_host": imap_host,
        "imap_port": imap_port,
        "from_email": from_email,
        "from_name": from_name,
        "enabled": enabled,
        "configured": configured,
        "http_api_configured": has_http_api,
    }


def _wrap_agroconnect_email_html(subject: str, body_text: str, sender_label: str = "AGROCONNECT") -> str:
    safe_paragraphs = "".join(
        f"<p style='margin:0 0 12px 0;line-height:1.6;color:#334155;'>{line}</p>"
        for line in body_text.strip().splitlines()
        if line.strip()
    )
    return f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>{subject}</title></head>
<body style="font-family:Arial,sans-serif;background-color:#f8fafc;margin:0;padding:24px;color:#1e293b;">
  <div style="max-width:560px;margin:0 auto;background-color:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
    <div style="background-color:#064e3b;padding:22px 24px;">
      <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:800;">AGROCONNECT</h1>
      <p style="color:#a7f3d0;margin:4px 0 0 0;font-size:12px;">{sender_label} • Farm-to-Buyer Marketplace</p>
    </div>
    <div style="padding:26px 24px;font-size:14px;">
      <h2 style="margin:0 0 16px 0;font-size:17px;color:#0f172a;">{subject}</h2>
      {safe_paragraphs}
    </div>
    <div style="background-color:#f1f5f9;padding:14px 24px;text-align:center;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
      Sent securely via AGROCONNECT Platform Messaging • Reply directly to respond
    </div>
  </div>
</body>
</html>"""


def _attempt_http_email_delivery(
    from_email: str,
    from_name: str,
    recipient_email: str,
    subject: str,
    body_text: str,
    body_html: str,
    reply_to: Optional[str] = None,
) -> Optional[str]:
    """
    Sends email over HTTPS (port 443) when BREVO_API_KEY or RESEND_API_KEY is set.
    Bypasses outbound SMTP port blocks (e.g., Render free tier blocking ports 25/465/587).
    Returns provider name on success, or None if no HTTPS email API key is configured.
    """
    brevo_key = (os.getenv("BREVO_API_KEY") or "").strip()
    if brevo_key:
        payload: Dict[str, Any] = {
            "sender": {"name": from_name, "email": from_email},
            "to": [{"email": recipient_email}],
            "subject": subject,
            "textContent": body_text,
            "htmlContent": body_html,
        }
        if reply_to:
            payload["replyTo"] = {"email": reply_to}
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={"api-key": brevo_key, "Content-Type": "application/json"},
                json=payload,
            )
            if resp.status_code >= 400:
                raise RuntimeError(f"Brevo API HTTP {resp.status_code}: {resp.text[:300]}")
        return "brevo"

    resend_key = (os.getenv("RESEND_API_KEY") or "").strip()
    if resend_key:
        payload = {
            "from": f"{from_name} <{from_email}>",
            "to": [recipient_email],
            "subject": subject,
            "text": body_text,
            "html": body_html,
        }
        if reply_to:
            payload["reply_to"] = reply_to
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {resend_key}", "Content-Type": "application/json"},
                json=payload,
            )
            if resp.status_code >= 400:
                raise RuntimeError(f"Resend API HTTP {resp.status_code}: {resp.text[:300]}")
        return "resend"

    return None


def _attempt_smtp_delivery(
    host: str,
    port: int,
    smtp_user: str,
    smtp_password: str,
    from_email: str,
    clean_recipient: str,
    raw_message: str,
    use_ssl: bool,
    timeout: int = 20,
) -> None:
    """Executes a single SMTP TLS or SSL delivery attempt with RFC-compliant EHLO handshake."""
    context = ssl.create_default_context()
    if use_ssl:
        with smtplib.SMTP_SSL(host, port, local_hostname="agroconnect.local", timeout=timeout, context=context) as server:
            server.ehlo()
            server.login(smtp_user, smtp_password)
            server.sendmail(from_email, [clean_recipient], raw_message)
    else:
        with smtplib.SMTP(host, port, local_hostname="agroconnect.local", timeout=timeout) as server:
            server.ehlo()
            server.starttls(context=context)
            server.ehlo()
            server.login(smtp_user, smtp_password)
            server.sendmail(from_email, [clean_recipient], raw_message)


def send_email_message(
    db: Session,
    recipient_email: str,
    subject: str,
    body_text: str,
    body_html: Optional[str] = None,
    reply_to: Optional[str] = None,
    sender_user_id: Optional[int] = None,
    recipient_user_id: Optional[int] = None,
    category: str = "USER_MESSAGE",
    persist: bool = True,
) -> Dict[str, Any]:
    """
    Sends an email via the active SMTP account (if configured) and persists a record
    in `email_messages` so users and admins can track sent/received messages inside the app.
    """
    cfg = get_effective_email_config(db)
    clean_recipient = recipient_email.strip().lower()

    if recipient_user_id is None:
        rec_user = db.query(User).filter(func.lower(User.email) == clean_recipient).first()
        if rec_user:
            recipient_user_id = rec_user.id

    sender_label = cfg["from_email"]
    if sender_user_id:
        sender_user = db.query(User).filter(User.id == sender_user_id).first()
        if sender_user:
            sender_label = sender_user.email
            if not reply_to:
                reply_to = sender_user.email

    html_payload = body_html or _wrap_agroconnect_email_html(subject, body_text, cfg["from_name"])
    msg_id = make_msgid(domain="agroconnect.local")

    status = "QUEUED"
    error_detail = None

    has_http_api = bool((os.getenv("BREVO_API_KEY") or "").strip() or (os.getenv("RESEND_API_KEY") or "").strip())
    if has_http_api and os.getenv("TESTING") != "true":
        try:
            provider = _attempt_http_email_delivery(
                from_email=cfg["from_email"],
                from_name=cfg["from_name"],
                recipient_email=clean_recipient,
                subject=subject,
                body_text=body_text,
                body_html=html_payload,
                reply_to=reply_to,
            )
            if provider:
                status = "SENT"
                logger.info(f"Email delivered via {provider} HTTPS API to {clean_recipient}")
        except Exception as exc:
            status = "FAILED"
            error_detail = str(exc)
            logger.error(f"HTTPS email API dispatch failed for {clean_recipient}: {error_detail}")
    elif cfg["enabled"] and cfg["configured"] and os.getenv("TESTING") != "true":
        try:
            mime_msg = MIMEMultipart("alternative")
            mime_msg["Subject"] = subject
            mime_msg["From"] = f"{cfg['from_name']} <{cfg['from_email']}>"
            mime_msg["To"] = clean_recipient
            mime_msg["Message-ID"] = msg_id
            if reply_to:
                mime_msg["Reply-To"] = reply_to

            mime_msg.attach(MIMEText(body_text, "plain", "utf-8"))
            mime_msg.attach(MIMEText(html_payload, "html", "utf-8"))
            raw_payload = mime_msg.as_string()

            configured_port = int(cfg["smtp_port"] or 587)
            attempts = [(configured_port, configured_port == 465)]
            if configured_port == 587:
                attempts.append((465, True))
            elif configured_port == 465:
                attempts.append((587, False))
            else:
                # Try toggling SSL vs STARTTLS on custom ports too
                attempts.append((configured_port, not (configured_port == 465)))

            last_exc: Optional[Exception] = None
            delivered = False
            for try_port, use_ssl in attempts:
                try:
                    _attempt_smtp_delivery(
                        host=cfg["smtp_host"],
                        port=try_port,
                        smtp_user=cfg["smtp_user"],
                        smtp_password=cfg["smtp_password"],
                        from_email=cfg["from_email"],
                        clean_recipient=clean_recipient,
                        raw_message=raw_payload,
                        use_ssl=use_ssl,
                    )
                    delivered = True
                    break
                except smtplib.SMTPAuthenticationError as auth_exc:
                    last_exc = auth_exc
                    break
                except (smtplib.SMTPServerDisconnected, ssl.SSLError, OSError, TimeoutError) as conn_exc:
                    last_exc = conn_exc
                    logger.warning(f"SMTP attempt ({cfg['smtp_host']}:{try_port}, ssl={use_ssl}) failed: {conn_exc}")
                    continue

            if delivered:
                status = "SENT"
                logger.info(f"Email delivered via SMTP to {clean_recipient}")
            else:
                raise last_exc or RuntimeError("Unknown SMTP delivery failure")
        except Exception as exc:
            status = "FAILED"
            raw_err = str(exc)
            if "Connection unexpectedly closed" in raw_err or isinstance(exc, (smtplib.SMTPServerDisconnected, TimeoutError)):
                error_detail = (
                    f"{raw_err}. Tried port {cfg['smtp_port']} and fallback TLS/SSL on {cfg['smtp_host']}. "
                    "Verify: (1) For Gmail, use smtp.gmail.com with a 16-char Google App Password; "
                    "(2) Outlook personal accounts block basic SMTP password login; "
                    "(3) Your ISP/Antivirus Mail Shield may be blocking ports 465/587 (try Brevo/Resend SMTP on port 2525)."
                )
            else:
                error_detail = raw_err
            logger.error(f"SMTP dispatch failed for {clean_recipient}: {error_detail}")
    else:
        # In-app delivery / sandbox fallback when SMTP is not yet configured or during tests
        status = "SENT" if os.getenv("TESTING") == "true" else "QUEUED"
        if not cfg["configured"]:
            error_detail = "SMTP credentials not configured yet; message saved to in-app mailbox."

    email_record = None
    if persist:
        email_record = EmailMessage(
            sender_user_id=sender_user_id,
            recipient_user_id=recipient_user_id,
            sender_email=sender_label,
            recipient_email=clean_recipient,
            subject=subject.strip(),
            body_text=body_text.strip(),
            body_html=html_payload,
            direction="OUTBOUND",
            category=category,
            status=status,
            external_message_id=msg_id,
            is_read=False,
            error_detail=error_detail,
        )
        db.add(email_record)
        db.commit()
        db.refresh(email_record)

    return {
        "record": email_record,
        "status": status,
        "error_detail": error_detail,
        "smtp_delivered": status == "SENT" and cfg["configured"] and os.getenv("TESTING") != "true",
    }


def _decode_mime_header(raw_val: str) -> str:
    if not raw_val:
        return ""
    parts = decode_header(raw_val)
    decoded = []
    for text_part, charset in parts:
        if isinstance(text_part, bytes):
            decoded.append(text_part.decode(charset or "utf-8", errors="replace"))
        else:
            decoded.append(text_part)
    return "".join(decoded)


def _extract_email_body(msg) -> str:
    if msg.is_multipart():
        for part in msg.walk():
            ctype = part.get_content_type()
            disp = str(part.get("Content-Disposition") or "")
            if ctype == "text/plain" and "attachment" not in disp:
                payload = part.get_payload(decode=True)
                if payload:
                    return payload.decode(part.get_content_charset() or "utf-8", errors="replace")
        for part in msg.walk():
            if part.get_content_type() == "text/html":
                payload = part.get_payload(decode=True)
                if payload:
                    return payload.decode(part.get_content_charset() or "utf-8", errors="replace")
    else:
        payload = msg.get_payload(decode=True)
        if payload:
            return payload.decode(msg.get_content_charset() or "utf-8", errors="replace")
    return ""


def sync_imap_inbox(db: Session, limit: int = 20) -> Dict[str, Any]:
    """
    Fetches inbound email messages from the configured IMAP mailbox into `email_messages`
    so Admin and platform users can receive external email replies inside AGROCONNECT.
    """
    cfg = get_effective_email_config(db)
    if not cfg["imap_host"] or not cfg["smtp_user"] or not cfg["smtp_password"]:
        return {
            "synced_count": 0,
            "configured": False,
            "message": "IMAP host and email credentials must be configured to fetch external emails.",
        }

    if os.getenv("TESTING") == "true":
        return {"synced_count": 0, "configured": True, "message": "Test mode skipped live IMAP."}

    synced = 0
    try:
        mail = imaplib.IMAP4_SSL(cfg["imap_host"], int(cfg["imap_port"]))
        mail.login(cfg["smtp_user"], cfg["smtp_password"])
        mail.select("INBOX")

        typ, data = mail.search(None, "ALL")
        if typ != "OK" or not data or not data[0]:
            mail.logout()
            return {"synced_count": 0, "configured": True, "message": "Inbox is empty."}

        id_list = data[0].split()[-limit:]
        for num in reversed(id_list):
            typ_f, msg_data = mail.fetch(num, "(RFC822)")
            if typ_f != "OK" or not msg_data:
                continue
            raw_bytes = msg_data[0][1]
            parsed = py_email.message_from_bytes(raw_bytes)
            ext_id = (parsed.get("Message-ID") or f"imap-{num.decode()}").strip()

            exists = db.query(EmailMessage).filter(EmailMessage.external_message_id == ext_id).first()
            if exists:
                continue

            _, from_addr = parseaddr(parsed.get("From") or "")
            _, to_addr = parseaddr(parsed.get("To") or cfg["from_email"])
            from_addr = (from_addr or "unknown@sender").lower()
            to_addr = (to_addr or cfg["from_email"]).lower()
            subject = _decode_mime_header(parsed.get("Subject") or "(No Subject)")
            body_text = _extract_email_body(parsed).strip() or "(Empty message body)"

            sender_u = db.query(User).filter(func.lower(User.email) == from_addr).first()
            rec_u = db.query(User).filter(func.lower(User.email) == to_addr).first()
            if not rec_u:
                # Default general inbox messages to System Admin
                rec_u = db.query(User).filter(User.role == "admin").first()

            db.add(
                EmailMessage(
                    sender_user_id=sender_u.id if sender_u else None,
                    recipient_user_id=rec_u.id if rec_u else None,
                    sender_email=from_addr,
                    recipient_email=to_addr,
                    subject=subject[:255],
                    body_text=body_text[:10000],
                    direction="INBOUND",
                    category="INBOUND_EMAIL",
                    status="RECEIVED",
                    external_message_id=ext_id[:255],
                    is_read=False,
                )
            )
            synced += 1

        db.commit()
        mail.logout()
        return {"synced_count": synced, "configured": True, "message": f"Synced {synced} new email(s) from inbox."}
    except Exception as exc:
        logger.error(f"IMAP sync error: {exc}")
        return {"synced_count": synced, "configured": True, "error": str(exc), "message": f"IMAP sync failed: {exc}"}
