import os
import sys
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
import logging
import urllib.request
import urllib.parse
import json

from app.config import settings

logger = logging.getLogger("agroconnect.otp")

# Force UTF-8 output on Windows so emoji/unicode in print() never cause UnicodeEncodeError
if sys.stdout.encoding and sys.stdout.encoding.lower() not in ("utf-8", "utf8"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

def mask_identifier(identifier: str) -> str:
    """Mask email or phone number for safe display (e.g. kw***@gmail.com, +233****456)."""
    identifier = identifier.strip()
    if "@" in identifier:
        parts = identifier.split("@")
        name = parts[0]
        domain = parts[1]
        if len(name) <= 2:
            masked_name = name[0] + "*"
        else:
            masked_name = name[:2] + "*" * (len(name) - 3) + name[-1]
        return f"{masked_name}@{domain}"
    else:
        # Phone number
        if len(identifier) <= 4:
            return "****"
        return f"{identifier[:4]}****{identifier[-3:]}"

def send_email_otp(recipient_email: str, otp_code: str, validity_minutes: int = 10) -> bool:
    """
    Sends an OTP verification code via SMTP email to the user's mobile device / mail client.
    """
    subject = f"{otp_code} is your AGROCONNECT verification code"
    
    html_content = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>AGROCONNECT Security Verification</title>
</head>
<body style="font-family: Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b;">
  <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
    <div style="background-color: #064e3b; padding: 28px 24px; text-align: center;">
      <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 700; letter-spacing: 0.5px;">AGROCONNECT</h1>
      <p style="color: #a7f3d0; margin: 6px 0 0 0; font-size: 13px;">Takoradi Technical University • Secure Access</p>
    </div>
    
    <div style="padding: 32px 28px;">
      <h2 style="font-size: 18px; color: #0f172a; margin-top: 0;">Account Verification Code</h2>
      <p style="font-size: 14px; line-height: 1.6; color: #475569;">
        You recently initiated an account registration or verification on <strong>AGROCONNECT</strong>. Use the one-time verification code below on your device to complete the process:
      </p>
      
      <div style="margin: 28px 0; text-align: center;">
        <div style="display: inline-block; background-color: #ecfdf5; border: 2px dashed #059669; border-radius: 12px; padding: 16px 36px;">
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #065f46; font-family: monospace;">{otp_code}</span>
        </div>
        <p style="font-size: 12px; color: #64748b; margin-top: 10px;">Valid for <strong>{validity_minutes} minutes</strong></p>
      </div>
      
      <p style="font-size: 13px; line-height: 1.5; color: #64748b;">
        <p style="font-size: 13px; line-height: 1.5; color: #64748b;">
        [!] <em>Security Warning: Never share this code with anyone. AGROCONNECT representatives will never ask for your verification code.</em>
      </p>
    </div>
    
    <div style="background-color: #f1f5f9; padding: 16px 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8;">
      © 2026 AGROCONNECT • Takoradi Technical University Computer Science Dept.
    </div>
  </div>
</body>
</html>
"""

    text_content = f"""AGROCONNECT Security Verification

Your one-time verification code is: {otp_code}

This code is valid for {validity_minutes} minutes.
Never share this code with anyone.

Takoradi Technical University Computer Science Dept.
"""

    smtp_host = getattr(settings, "SMTP_HOST", "") or os.getenv("SMTP_HOST", "")
    smtp_port = int(getattr(settings, "SMTP_PORT", 587) or os.getenv("SMTP_PORT", 587))
    smtp_user = getattr(settings, "SMTP_USER", "") or os.getenv("SMTP_USER", "")
    smtp_password = getattr(settings, "SMTP_PASSWORD", "") or os.getenv("SMTP_PASSWORD", "")
    from_email = getattr(settings, "EMAILS_FROM_EMAIL", "noreply@agroconnect.com") or os.getenv("EMAILS_FROM_EMAIL", "noreply@agroconnect.com")

    # If live SMTP host & user credentials are configured, send real email over SMTP
    if smtp_host and smtp_user:
        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = f"AGROCONNECT <{from_email}>"
            msg["To"] = recipient_email

            msg.attach(MIMEText(text_content, "plain"))
            msg.attach(MIMEText(html_content, "html"))

            with smtplib.SMTP(smtp_host, smtp_port, timeout=10) as server:
                server.starttls()
                server.login(smtp_user, smtp_password)
                server.sendmail(from_email, [recipient_email], msg.as_string())

            logger.info(f"OTP successfully delivered via SMTP to {mask_identifier(recipient_email)}")
            print(f"[OTP DISPATCH - EMAIL] Successfully dispatched OTP to {recipient_email}")
            return True
        except Exception as e:
            logger.error(f"Failed to send email OTP via SMTP: {e}")
            print(f"[OTP DISPATCH - EMAIL ERROR] SMTP dispatch failed: {e}")
            # Fallback to local dispatch log
    
    # If SMTP is not yet configured, log dispatch to server output so development and testing proceed seamlessly
    print(f"\n=======================================================")
    print(f"[EMAIL OTP] Dispatching to device: {recipient_email}")
    print(f"   OTP Code  : {otp_code}")
    print(f"   Valid For : {validity_minutes} minutes")
    print(f"   Notice    : Set SMTP_HOST & SMTP_USER in .env for live email delivery.")
    print(f"=======================================================\n")
    return True

def send_sms_otp(phone_number: str, otp_code: str, validity_minutes: int = 10) -> bool:
    """
    Sends an SMS OTP verification code to the user's mobile device via SMS Gateway (e.g. Hubtel, Arkesel, Twilio).
    """
    message = f"Your AGROCONNECT code is {otp_code}. Valid for {validity_minutes} mins. Do not share with anyone."
    sms_api_key = getattr(settings, "SMS_API_KEY", "") or os.getenv("SMS_API_KEY", "")
    sms_gateway_url = getattr(settings, "SMS_GATEWAY_URL", "") or os.getenv("SMS_GATEWAY_URL", "")
    sms_sender_id = getattr(settings, "SMS_SENDER_ID", "AGROCONNECT") or os.getenv("SMS_SENDER_ID", "AGROCONNECT")

    # If SMS Gateway configured (e.g. Arkesel or Hubtel HTTP API in Ghana)
    if sms_gateway_url and sms_api_key:
        try:
            payload = json.dumps({
                "sender": sms_sender_id,
                "message": message,
                "recipients": [phone_number.strip()]
            }).encode('utf-8')

            req = urllib.request.Request(
                sms_gateway_url,
                data=payload,
                headers={
                    "Content-Type": "application/json",
                    "api-key": sms_api_key
                },
                method="POST"
            )
            with urllib.request.urlopen(req, timeout=10) as response:
                res_data = response.read().decode('utf-8')
                logger.info(f"SMS OTP dispatched via gateway: {res_data}")
                print(f"[OTP DISPATCH - SMS] Successfully sent SMS to {phone_number}")
                return True
        except Exception as e:
            logger.error(f"Failed to send SMS OTP via gateway: {e}")
            print(f"[OTP DISPATCH - SMS ERROR] SMS Gateway dispatch failed: {e}")

    # Fallback / Development log
    print(f"\n=======================================================")
    print(f"[SMS OTP] Dispatching to mobile: {phone_number}")
    print(f"   OTP Code  : {otp_code}")
    print(f"   Message   : {message}")
    print(f"   Notice    : Set SMS_GATEWAY_URL & SMS_API_KEY in .env for live telecom delivery.")
    print(f"=======================================================\n")
    return True

def dispatch_otp(identifier: str, otp_code: str, validity_minutes: int = 10) -> dict:
    """
    Automatically routes OTP to mobile device via Email or SMS based on the identifier format.
    """
    clean_id = identifier.strip().lower()
    if "@" in clean_id:
        success = send_email_otp(clean_id, otp_code, validity_minutes)
        channel = "email"
    else:
        success = send_sms_otp(clean_id, otp_code, validity_minutes)
        channel = "sms"

    return {
        "success": success,
        "channel": channel,
        "masked_identifier": mask_identifier(clean_id)
    }
