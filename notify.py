"""Optional Telegram owner alerts & Parcha photo backup (no-op when bot token/chat_id are unset)."""
from __future__ import annotations

import logging
from pathlib import Path
import httpx

import app_config

logger = logging.getLogger("kanha.notify")


async def send_telegram_alert(message: str) -> bool:
    """Send a concise plain-text notification to the owner's Telegram."""
    token = app_config.TELEGRAM_BOT_TOKEN
    chat_id = app_config.TELEGRAM_CHAT_ID
    if not token or not chat_id:
        return False

    url = f"https://api.telegram.org/bot{token}/sendMessage"
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                url,
                json={
                    "chat_id": chat_id,
                    "text": message,
                    "disable_web_page_preview": True,
                },
            )
            return resp.status_code == 200
    except Exception as exc:  # pragma: no cover - network failures shouldn't block orders
        logger.warning("Telegram alert skipped: %s", exc)
        return False


async def send_telegram_photo(file_path: Path, caption: str = "") -> bool:
    """Back up an uploaded prescription (photo or PDF) permanently to the owner's Telegram."""
    token = app_config.TELEGRAM_BOT_TOKEN
    chat_id = app_config.TELEGRAM_CHAT_ID
    if not token or not chat_id or not file_path.is_file():
        return False

    is_pdf = file_path.suffix.lower() == ".pdf"
    endpoint = "sendDocument" if is_pdf else "sendPhoto"
    field_name = "document" if is_pdf else "photo"
    url = f"https://api.telegram.org/bot{token}/{endpoint}"

    try:
        data = {"chat_id": chat_id, "caption": (caption or "")[:1000]}
        content = file_path.read_bytes()
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                url,
                data=data,
                files={field_name: (file_path.name, content)},
            )
            return resp.status_code == 200
    except Exception as exc:  # pragma: no cover
        logger.warning("Telegram photo backup skipped: %s", exc)
        return False
