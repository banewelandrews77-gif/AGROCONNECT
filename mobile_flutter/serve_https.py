"""
Single-origin local HTTPS + HTTP dev server for AGROCONNECT Mobile (Flutter Web).

Serves:
  - HTTPS on https://<LAN_IP>:8443 -> Flutter mobile app + /api + wss:// /api/live/ws + /uploads
  - HTTP  on http://0.0.0.0:8000    -> Same FastAPI app instance (for Next.js web proxy & health checks)

Sharing ONE FastAPI instance ensures live video WebSockets (in-memory room manager)
connect phone broadcasters (HTTPS) and desktop web viewers (localhost:3000) seamlessly!
"""

import asyncio
import datetime
import ipaddress
import mimetypes
import os
import pathlib
import socket
import sys
import uvicorn
from fastapi import HTTPException
from fastapi.responses import FileResponse

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent
BACKEND_DIR = REPO_ROOT / "backend"
WEB_BUILD_DIR = pathlib.Path(__file__).resolve().parent / "build" / "web"
CERT_DIR = pathlib.Path(__file__).resolve().parent / ".certs"
CERT_FILE = CERT_DIR / "dev_cert.pem"
KEY_FILE = CERT_DIR / "dev_key.pem"
IP_MARKER = CERT_DIR / "cert_ip.txt"

HTTPS_PORT = int(os.environ.get("MOBILE_HTTPS_PORT", "8443"))
HTTP_PORT = int(os.environ.get("BACKEND_HTTP_PORT", "8000"))

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/wasm", ".wasm")
mimetypes.add_type("application/json", ".json")


def detect_lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            if ip and not ip.startswith("127."):
                return ip
    except OSError:
        pass
    try:
        return socket.gethostbyname(socket.gethostname())
    except OSError:
        return "127.0.0.1"


def ensure_dev_cert(lan_ip: str) -> None:
    CERT_DIR.mkdir(parents=True, exist_ok=True)
    if (
        CERT_FILE.exists()
        and KEY_FILE.exists()
        and IP_MARKER.exists()
        and IP_MARKER.read_text(encoding="utf-8").strip() == lan_ip
    ):
        return

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = issuer = x509.Name(
        [
            x509.NameAttribute(NameOID.COMMON_NAME, f"AGROCONNECT Local Dev ({lan_ip})"),
            x509.NameAttribute(NameOID.ORGANIZATION_NAME, "AGROCONNECT Dev"),
        ]
    )

    san_entries: list[x509.GeneralName] = [
        x509.DNSName("localhost"),
        x509.IPAddress(ipaddress.ip_address("127.0.0.1")),
    ]
    try:
        ip_obj = ipaddress.ip_address(lan_ip)
        if str(ip_obj) != "127.0.0.1":
            san_entries.append(x509.IPAddress(ip_obj))
    except ValueError:
        pass

    now = datetime.datetime.now(datetime.timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(days=1))
        .not_valid_after(now + datetime.timedelta(days=365))
        .add_extension(x509.SubjectAlternativeName(san_entries), critical=False)
        .sign(key, hashes.SHA256())
    )

    KEY_FILE.write_bytes(
        key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.TraditionalOpenSSL,
            encryption_algorithm=serialization.NoEncryption(),
        )
    )
    CERT_FILE.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    IP_MARKER.write_text(lan_ip, encoding="utf-8")


def build_combined_app(lan_ip: str):
    if not WEB_BUILD_DIR.exists():
        raise RuntimeError(
            f"Flutter web build not found at {WEB_BUILD_DIR}. "
            "Run: flutter build web --dart-define=API_BASE_URL=SAME_ORIGIN"
        )

    origins = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        f"http://{lan_ip}:3000",
        f"http://{lan_ip}:8000",
        f"https://{lan_ip}:{HTTPS_PORT}",
        f"https://localhost:{HTTPS_PORT}",
        f"https://127.0.0.1:{HTTPS_PORT}",
    ]
    os.environ.setdefault("ALLOWED_ORIGINS", ",".join(origins))
    os.chdir(str(BACKEND_DIR))
    sys.path.insert(0, str(BACKEND_DIR))

    from app.main import app  # noqa: E402

    # Remove only the JSON root route so "/" serves the Flutter mobile app.
    app.router.routes = [
        r for r in app.router.routes if getattr(r, "path", None) != "/"
    ]

    build_root = WEB_BUILD_DIR.resolve()
    index_file = build_root / "index.html"

    def _safe_file(rel_path: str) -> pathlib.Path | None:
        clean = rel_path.lstrip("/")
        if not clean:
            return index_file
        candidate = (build_root / clean).resolve()
        try:
            candidate.relative_to(build_root)
        except ValueError:
            return None
        if candidate.is_file():
            return candidate
        return None

    @app.get("/", include_in_schema=False)
    async def serve_flutter_root():
        return FileResponse(index_file, media_type="text/html")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_flutter_spa(full_path: str):
        if full_path.startswith(("api/", "uploads/")):
            raise HTTPException(status_code=404, detail="Not found")
        target = _safe_file(full_path)
        if target is not None:
            return FileResponse(target)
        # SPA fallback for deep links like /live?stream=9
        return FileResponse(index_file, media_type="text/html")

    return app


async def main() -> None:
    lan_ip = detect_lan_ip()
    ensure_dev_cert(lan_ip)
    app = build_combined_app(lan_ip)

    http_config = uvicorn.Config(
        app,
        host="0.0.0.0",
        port=HTTP_PORT,
        log_level="info",
    )
    https_config = uvicorn.Config(
        app,
        host="0.0.0.0",
        port=HTTPS_PORT,
        ssl_keyfile=str(KEY_FILE),
        ssl_certfile=str(CERT_FILE),
        log_level="info",
    )

    print("=" * 64)
    print(f"AGROCONNECT Mobile App (HTTPS + Camera/Mic): https://{lan_ip}:{HTTPS_PORT}")
    print(f"AGROCONNECT Backend API (HTTP for Web App):  http://127.0.0.1:{HTTP_PORT}")
    print("=" * 64, flush=True)

    http_server = uvicorn.Server(http_config)
    https_server = uvicorn.Server(https_config)
    await asyncio.gather(http_server.serve(), https_server.serve())


if __name__ == "__main__":
    asyncio.run(main())
