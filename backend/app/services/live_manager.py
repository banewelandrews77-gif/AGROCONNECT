import base64
import hashlib
import hmac
import json
import os
from datetime import datetime, timedelta, timezone
from typing import Dict, Any, Optional, Tuple
from fastapi import WebSocket

from app.config import settings


def issue_stream_token(
    stream_id: int,
    channel_name: str,
    uid: int,
    role: str,
    ttl_seconds: int = 7200
) -> Tuple[str, datetime]:
    """
    Generates a short-lived HMAC-SHA256 signed streaming credential token.
    Secrets never leave the server (PRD LS-FR-003 & Section 12).
    """
    if role not in ("host", "audience"):
        raise ValueError("Invalid stream role")

    expires_at = datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)
    payload = {
        "sid": stream_id,
        "ch": channel_name,
        "uid": uid,
        "role": role,
        "can_publish": role == "host",
        "exp": int(expires_at.timestamp()),
    }
    raw_bytes = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    payload_b64 = base64.urlsafe_b64encode(raw_bytes).decode("utf-8").rstrip("=")
    sig = hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        payload_b64.encode("utf-8"),
        hashlib.sha256
    ).hexdigest()
    return f"{payload_b64}.{sig}", expires_at


def verify_stream_token(token: str, expected_stream_id: Optional[int] = None) -> Optional[Dict[str, Any]]:
    """
    Verifies a server-issued short-lived streaming token.
    Returns decoded payload or None if invalid or expired.
    """
    try:
        parts = token.split(".")
        if len(parts) != 2:
            return None
        payload_b64, sig = parts
        expected_sig = hmac.new(
            settings.SECRET_KEY.encode("utf-8"),
            payload_b64.encode("utf-8"),
            hashlib.sha256
        ).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            return None

        padded = payload_b64 + "=" * (-len(payload_b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.encode("utf-8")).decode("utf-8"))

        if int(payload.get("exp", 0)) < int(datetime.now(timezone.utc).timestamp()):
            return None
        if expected_stream_id is not None and int(payload.get("sid", -1)) != int(expected_stream_id):
            return None
        return payload
    except Exception:
        return None


def get_public_provider_config() -> Tuple[str, Optional[str]]:
    agora_app_id = os.getenv("AGORA_APP_ID") or None
    provider = "agora" if agora_app_id else "webrtc_signaling"
    return provider, agora_app_id


class LiveRoomManager:
    """
    Manages WebSocket connections per live stream room for:
    - Real-time comments & moderation events
    - Concurrent viewer counts
    - Peer-to-peer WebRTC broadcast signaling (host -> audience)
    Keyed by unique conn_id so multiple tabs (even same account) never collide.
    """
    def __init__(self):
        # stream_id -> dict[conn_id, dict[user_id, role, ws, has_video, has_audio]]
        self.rooms: Dict[int, Dict[str, Dict[str, Any]]] = {}

    async def connect(self, stream_id: int, conn_id: str, user_id: int, role: str, websocket: WebSocket):
        await websocket.accept()
        room = self.rooms.setdefault(stream_id, {})
        room[conn_id] = {
            "conn_id": conn_id,
            "user_id": user_id,
            "role": role,
            "ws": websocket,
            "has_video": False,
            "has_audio": False,
        }

    def disconnect(self, stream_id: int, conn_id: str):
        room = self.rooms.get(stream_id)
        if not room:
            return
        room.pop(conn_id, None)
        if not room:
            self.rooms.pop(stream_id, None)

    def set_host_media_status(self, stream_id: int, conn_id: str, has_video: bool, has_audio: bool):
        room = self.rooms.get(stream_id, {})
        entry = room.get(conn_id)
        if entry and entry.get("role") == "host":
            entry["has_video"] = has_video
            entry["has_audio"] = has_audio

    def get_viewer_count(self, stream_id: int) -> int:
        room = self.rooms.get(stream_id, {})
        return sum(1 for info in room.values() if info.get("role") == "audience")

    def get_host_entry(self, stream_id: int) -> Optional[Dict[str, Any]]:
        room = self.rooms.get(stream_id, {})
        for info in room.values():
            if info.get("role") == "host":
                return info
        return None

    def get_host_ws(self, stream_id: int) -> Optional[WebSocket]:
        entry = self.get_host_entry(stream_id)
        return entry.get("ws") if entry else None

    async def send_to_conn(self, stream_id: int, target_conn_id: str, message: dict):
        room = self.rooms.get(stream_id, {})
        entry = room.get(target_conn_id)
        if entry and entry.get("ws"):
            try:
                await entry["ws"].send_json(message)
            except Exception:
                pass

    async def broadcast_room(self, stream_id: int, message: dict):
        room = self.rooms.get(stream_id, {})
        for cid, entry in list(room.items()):
            ws = entry.get("ws")
            if ws:
                try:
                    await ws.send_json(message)
                except Exception:
                    pass


live_room_manager = LiveRoomManager()
