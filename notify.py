"""Optional Telegram owner alerts (no-op when bot token/chat_id are unset)."""
from __future__ import annotations

import logging
import httpx

import app_config

logger = logging.getLogger("kanha.notify")


async def send_telegram_alert(message: str) -> bool:
    """Send a concise HTML/Markdown-free plain notification to the owner's Telegram."""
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
