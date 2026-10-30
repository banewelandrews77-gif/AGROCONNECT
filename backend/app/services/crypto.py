import base64
import hashlib
from cryptography.fernet import Fernet
from app.config import settings

def _get_fernet_key() -> bytes:
    # Derive a consistent 32-byte url-safe base64 key from settings.SECRET_KEY
    digest = hashlib.sha256(settings.SECRET_KEY.encode('utf-8')).digest()
    return base64.urlsafe_b64encode(digest)

_cipher = Fernet(_get_fernet_key())

def encrypt_value(raw_text: str | None) -> str | None:
    if raw_text is None:
        return None
    raw_str = str(raw_text).strip()
    if not raw_str:
        return ""
    # Avoid double encryption
    if raw_str.startswith("enc:"):
        return raw_str
    encrypted_bytes = _cipher.encrypt(raw_str.encode('utf-8'))
    return f"enc:{encrypted_bytes.decode('utf-8')}"

def decrypt_value(enc_text: str | None) -> str | None:
    if enc_text is None:
        return None
    enc_str = str(enc_text).strip()
    if not enc_str:
        return ""
    if not enc_str.startswith("enc:"):
        # Legacy or plaintext value, return as is
        return enc_str
    try:
        token = enc_str[4:].encode('utf-8')
        decrypted_bytes = _cipher.decrypt(token)
        return decrypted_bytes.decode('utf-8')
    except Exception:
        # Fallback to returning original if decryption fails
        return enc_str

def is_encrypted(val: str | None) -> bool:
    """Check if a string is encrypted with the enc: prefix."""
    return bool(val and str(val).startswith("enc:"))

def mask_sensitive(text: str | None, visible_end: int = 4) -> str:
    """Utility to mask sensitive info for logs, audit trails, and UI previews (e.g. ****1234)"""
    if not text:
        return "N/A"
    decrypted = decrypt_value(text) or ""
    if len(decrypted) <= visible_end:
        return "****"
    return f"{'*' * (len(decrypted) - visible_end)}{decrypted[-visible_end:]}"
