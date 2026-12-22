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


async def send_telegram_media_group(file_paths: list[Path], caption: str = "") -> bool:
    """Send up to 10 real product photos as a clean album in Telegram."""
    import json as _json

    token = app_config.TELEGRAM_BOT_TOKEN
    chat_id = app_config.TELEGRAM_CHAT_ID
    valid = [p for p in file_paths if p.is_file()][:10]
    if not token or not chat_id or not valid:
        return False

    if len(valid) == 1:
        return await send_telegram_photo(valid[0], caption=caption)

    media = []
    files: dict[str, tuple[str, bytes]] = {}
    for idx, fp in enumerate(valid):
        attach_key = f"photo_{idx}"
        entry: dict[str, str] = {"type": "photo", "media": f"attach://{attach_key}"}
        if idx == 0 and caption:
            entry["caption"] = caption[:1000]
        media.append(entry)
        files[attach_key] = (fp.name, fp.read_bytes())

    url = f"https://api.telegram.org/bot{token}/sendMediaGroup"
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                url,
                data={"chat_id": chat_id, "media": _json.dumps(media)},
                files=files,
            )
            return resp.status_code == 200
    except Exception as exc:  # pragma: no cover
        logger.warning("Telegram media group skipped: %s", exc)
        return False
