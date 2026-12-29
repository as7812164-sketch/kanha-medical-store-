"""Kanha Medical Store — FastAPI + SQLite Production Server."""
from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
import os
import re
import secrets
import time
import urllib.parse
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import app_config
import build_ref_db
import db
import notify

BASE_DIR = Path(__file__).resolve().parent
SAFE_UPLOAD_RE = re.compile(r"^rx_[a-f0-9]{24}\.(jpg|jpeg|png|webp|pdf)$")
ALLOWED_ORDER_STATUSES = {"new", "confirmed", "out_for_delivery", "delivered", "cancelled"}
ALLOWED_REFILL_STATUSES = {"none", "scheduled", "reminded", "completed", "skipped"}

# Simple in-memory sliding-window rate limiters (bounded to prevent memory abuse)
_FAILED_LOGINS: dict[str, list[float]] = {}
_CUSTOMER_FAILED_LOGINS: dict[str, list[float]] = {}
_ORDER_RATE: dict[str, list[float]] = {}
_CALLBACK_RATE: dict[str, list[float]] = {}
_REMINDER_TASK: asyncio.Task | None = None
_MAX_RATE_KEYS = 2000


def _get_client_ip(request: Request) -> str:
    xff = request.headers.get("x-forwarded-for", "").strip()
    if xff:
        first_ip = xff.split(",")[0].strip()
        if first_ip:
            return first_ip[:64]
    return request.client.host if request.client else "unknown"


def _is_https_request(request: Request | None) -> bool:
    if request is None:
        return False
    proto = request.headers.get("x-forwarded-proto", "").split(",")[0].strip().lower()
    return request.url.scheme == "https" or proto == "https"


def _prune_rate_bucket(bucket: dict[str, list[float]], key: str, window_sec: int, now: float) -> list[float]:
    if len(bucket) > _MAX_RATE_KEYS:
        cutoff = now - max(window_sec, 600)
        stale = [k for k, vals in bucket.items() if not vals or vals[-1] < cutoff]
        for k in stale:
            bucket.pop(k, None)
    recent = [t for t in bucket.get(key, []) if now - t < window_sec]
    if recent:
        bucket[key] = recent
    else:
        bucket.pop(key, None)
    return recent


def _record_rate_hit(bucket: dict[str, list[float]], key: str, window_sec: int, now: float) -> list[float]:
    recent = _prune_rate_bucket(bucket, key, window_sec, now)
    recent.append(now)
    bucket[key] = recent
    return recent


def _sign_session(exp_ts: int) -> str:
    payload = str(exp_ts).encode("utf-8")
    sig = hmac.new(app_config.SESSION_SECRET.encode("utf-8"), payload, hashlib.sha256).hexdigest()
    return f"{exp_ts}.{sig}"


def _verify_session(cookie_val: str | None) -> bool:
    if not cookie_val or "." not in cookie_val:
        return False
    ts_str, sig = cookie_val.split(".", 1)
    if not ts_str.isdigit():
        return False
    exp_ts = int(ts_str)
    if exp_ts < int(time.time()):
        return False
    expected = hmac.new(app_config.SESSION_SECRET.encode("utf-8"), ts_str.encode("utf-8"), hashlib.sha256).hexdigest()
    return hmac.compare_digest(sig, expected)


def require_admin(request: Request) -> None:
    if not _verify_session(request.cookies.get(app_config.ADMIN_COOKIE_NAME)):
        raise HTTPException(status_code=401, detail="Admin authentication required")


def _sign_customer_session(phone: str, exp_ts: int) -> str:
    payload = f"{phone}:{exp_ts}".encode("utf-8")
    sig = hmac.new(app_config.SESSION_SECRET.encode("utf-8"), payload, hashlib.sha256).hexdigest()
    return f"{phone}:{exp_ts}.{sig}"


def _verify_customer_session(cookie_val: str | None) -> str | None:
    if not cookie_val or "." not in cookie_val or ":" not in cookie_val:
        return None
    raw_payload, sig = cookie_val.split(".", 1)
    phone, ts_str = raw_payload.split(":", 1)
    if not ts_str.isdigit() or len(db.normalize_phone(phone)) < 10:
        return None
    if int(ts_str) < int(time.time()):
        return None
    expected = hmac.new(app_config.SESSION_SECRET.encode("utf-8"), raw_payload.encode("utf-8"), hashlib.sha256).hexdigest()
    return db.normalize_phone(phone) if hmac.compare_digest(sig, expected) else None


def _set_customer_cookie(response: Response, phone: str, request: Request | None = None) -> None:
    exp_ts = int(time.time()) + 30 * 86400
    response.set_cookie(
        key=app_config.CUSTOMER_COOKIE_NAME,
        value=_sign_customer_session(phone, exp_ts),
        httponly=True,
        samesite="lax",
        secure=_is_https_request(request),
        max_age=30 * 86400,
    )


def _validate_upload_magic(ext: str, header: bytes) -> bool:
    if ext == ".pdf":
        return header.startswith(b"%PDF")
    if ext in (".jpg", ".jpeg"):
        return header.startswith(b"\xff\xd8\xff")
    if ext == ".png":
        return header.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == ".webp":
        return header.startswith(b"RIFF") and header[8:12] == b"WEBP"
    return False


async def _save_rx_upload(upload: UploadFile) -> str:
    filename = (upload.filename or "").lower()
    ext = Path(filename).suffix
    if ext not in {".jpg", ".jpeg", ".png", ".webp", ".pdf"}:
        raise HTTPException(status_code=400, detail="Only JPG, PNG, WEBP, or PDF prescriptions are allowed")

    data = await upload.read(app_config.MAX_UPLOAD_BYTES + 1)
    if len(data) > app_config.MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Prescription file exceeds 10 MB limit")
    if len(data) < 12 or not _validate_upload_magic(ext, data[:16]):
        raise HTTPException(status_code=400, detail="Invalid or corrupted image/PDF file")

    app_config.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    safe_name = f"rx_{secrets.token_hex(12)}{ext}"
    (app_config.UPLOAD_DIR / safe_name).write_bytes(data)
    return safe_name


def _build_whatsapp_link(order: dict[str, Any]) -> str:
    clean_wa = re.sub(r"\D+", "", app_config.STORE_META["whatsappNumber"])
    lines = [
        f"*Order {order['order_code']} — {app_config.STORE_META['storeName']}*",
        f"Name: {order['customer_name']}",
        f"Mobile: {order['phone']}",
        f"Address: {order['address']}",
    ]
    if order["items"]:
        lines.append("")
        lines.append("*Medicines:*")
        for idx, item in enumerate(order["items"], 1):
            lines.append(f"{idx}. {item['name']} x {item['qty']} = ₹{int(item['lineTotal'])}")
        lines.append(f"*Total: ₹{int(order['total'])}* (Free Delivery)")
    if order["rx_filename"]:
        lines.append("Parcha website par upload kar diya hai (WhatsApp par bhi attach kar raha hu).")
    if order["course_days"] >= 15:
        lines.append(f"Course: {order['course_days']} Days Regular Course (Day-28 Reminder Active)")
    return f"https://wa.me/{clean_wa}?text={urllib.parse.quote(chr(10).join(lines))}"


async def _run_daily_refill_check_once() -> None:
    now = db.now_ist()
    if now.hour < 9:
        return
    today = db.today_ist_str()
    due_items = [
        item for item in db.get_due_refills(within_days=0)
        if item["lastRemindedDate"] != today
    ]
    if not due_items:
        return

    lines = [f"Kanha Medical Store — Day-28 Refill Follow-Up ({today}):"]
    for idx, item in enumerate(due_items[:20], 1):
        lines.append(f"{idx}. {item['customerName']} ({item['phone']}) — Due {item['refillDueDate']}")
    sent = await notify.send_telegram_alert("\n".join(lines))
    if sent:
        db.mark_refills_notified_today([item["id"] for item in due_items])


async def _refill_scheduler_loop() -> None:
    while True:
        try:
            await _run_daily_refill_check_once()
        except Exception:
            pass
        await asyncio.sleep(3600)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global _REMINDER_TASK
    db.init_db()
    build_ref_db.build_reference_db(force=False)
    app_config.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    _REMINDER_TASK = asyncio.create_task(_refill_scheduler_loop())
    try:
        yield
    finally:
        if _REMINDER_TASK:
            _REMINDER_TASK.cancel()


_ENABLE_DOCS = os.getenv("KANHA_ENABLE_DOCS", "").strip() == "1"
app = FastAPI(
    title="Kanha Medical Store API",
    lifespan=lifespan,
    docs_url="/docs" if _ENABLE_DOCS else None,
    redoc_url="/redoc" if _ENABLE_DOCS else None,
    openapi_url="/openapi.json" if _ENABLE_DOCS else None,
)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(self), microphone=(), geolocation=()")
    if _is_https_request(request):
        response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    path = request.url.path
    if path.startswith("/admin") or path.startswith("/api/admin") or path.startswith("/api/customer"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
        response.headers["Pragma"] = "no-cache"
        response.headers["X-Robots-Tag"] = "noindex, nofollow"
    return response


# ---------- Pydantic Models ----------
class VisitPayload(BaseModel):
    ad_source: str = "direct"
    utm_campaign: str = ""


class CallbackPayload(BaseModel):
    customer_name: str = Field(..., min_length=2, max_length=100)
    phone: str = Field(..., min_length=8, max_length=20)
    address: str = Field(default="", max_length=250)
    notes: str = Field(default="", max_length=300)
    course_days: int = Field(default=0, ge=0, le=90)
    ad_source: str = "direct"
    utm_campaign: str = ""


class LoginPayload(BaseModel):
    pin: str = Field(..., min_length=1, max_length=32)


class WalkInPayload(BaseModel):
    customer_name: str = Field(..., min_length=2, max_length=100)
    phone: str = Field(..., min_length=8, max_length=20)
    address: str = Field(default="Counter Walk-In, Gorakhpur", max_length=250)
    medicines_note: str = Field(default="Monthly Regular Course", max_length=400)
    total: float = Field(default=0, ge=0, le=100000)
    course_days: int = Field(default=30, ge=0, le=90)


class OrderPatchPayload(BaseModel):
    order_status: str | None = None
    refill_status: str | None = None
    course_days: int | None = Field(default=None, ge=0, le=90)


class MedicinePayload(BaseModel):
    id: str | None = None
    name: str = Field(..., min_length=2, max_length=120)
    composition: str = Field(default="", max_length=200)
    brand: str = Field(default="", max_length=100)
    category: str = Field(..., min_length=2, max_length=60)
    pack: str = Field(default="", max_length=80)
    mrp: float = Field(..., gt=0, le=100000)
    price: float = Field(..., gt=0, le=100000)
    rx: bool = False
    in_stock: bool = True


# ---------- Public Storefront Routes ----------
@app.get("/", response_class=HTMLResponse)
async def serve_home() -> FileResponse:
    return FileResponse(BASE_DIR / "index.html")


@app.get("/admin", response_class=HTMLResponse)
async def serve_admin() -> FileResponse:
    return FileResponse(BASE_DIR / "admin.html")


@app.get("/robots.txt", response_class=HTMLResponse)
async def serve_robots() -> Response:
    content = (
        "User-agent: *\n"
        "Allow: /\n"
        "Disallow: /admin\n"
        "Disallow: /api/\n"
        "Sitemap: https://kanha-medical-store.onrender.com/sitemap.xml\n"
    )
    return Response(content=content, media_type="text/plain; charset=utf-8")


@app.get("/sitemap.xml")
async def serve_sitemap() -> Response:
    today = db.today_ist_str()
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        "  <url>\n"
        "    <loc>https://kanha-medical-store.onrender.com/</loc>\n"
        f"    <lastmod>{today}</lastmod>\n"
        "    <changefreq>daily</changefreq>\n"
        "    <priority>1.0</priority>\n"
        "  </url>\n"
        "</urlset>\n"
    )
    return Response(content=xml, media_type="application/xml; charset=utf-8")


@app.get("/api/health")
async def health_check() -> dict[str, Any]:
    return {
        "ok": True,
        "db": "connected",
        "dbEngine": "postgres" if db.is_pg() else "sqlite",
        "telegramConfigured": bool(app_config.TELEGRAM_BOT_TOKEN and app_config.TELEGRAM_CHAT_ID),
        "todayIst": db.today_ist_str(),
    }


@app.get("/api/store-info")
async def get_store_info() -> dict[str, Any]:
    now = db.now_ist()
    hour_dec = now.hour + now.minute / 60.0
    timings = app_config.STORE_META["timings"]
    is_open = timings["openHour24"] <= hour_dec <= timings["closeHour24"]
    return {
        "store": app_config.STORE_META,
        "isOpen": is_open,
        "categories": app_config.CATEGORIES,
        "offers": app_config.OFFERS,
        "bestSellerIds": app_config.BEST_SELLER_IDS,
        "medicines": db.list_medicines(only_in_stock=True),
        "tracking": {
            "metaPixelId": app_config.META_PIXEL_ID,
            "gaMeasurementId": app_config.GA_MEASUREMENT_ID,
        },
    }


@app.get("/api/medicines/search")
async def search_medicines(q: str = "", limit: int = 12) -> dict[str, Any]:
    clean_q = (q or "").strip()
    capped = max(1, min(30, limit))
    if not clean_q:
        return {"storeResults": [], "refResults": [], "total": 0}

    q_low = clean_q.lower()
    store_meds = db.list_medicines(only_in_stock=True)
    store_hits = [
        m for m in store_meds
        if q_low in m["name"].lower()
        or q_low in m["composition"].lower()
        or q_low in m["brand"].lower()
        or q_low in m["category"].lower()
    ][:capped]

    store_names = {m["name"].lower() for m in store_hits}
    ref_hits = [
        r for r in build_ref_db.search_reference_medicines(clean_q, limit=capped)
        if r["name"].lower() not in store_names
    ][:capped]

    return {
        "storeResults": store_hits,
        "refResults": ref_hits,
        "total": len(store_hits) + len(ref_hits),
    }


@app.get("/api/medicines/detail/{med_id}")
async def medicine_detail(med_id: str) -> dict[str, Any]:
    detail = db.get_medicine_detail(med_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Medicine not found")
    return detail


class CustomerAuthPayload(BaseModel):
    phone: str = Field(..., min_length=8, max_length=20)
    pin: str = Field(..., min_length=4, max_length=6)
    name: str = Field("", max_length=100)
    address: str = Field("", max_length=250)
    landmark: str = Field("", max_length=120)
    ad_source: str = Field("direct", max_length=40)


class CustomerProfilePayload(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    address: str = Field(..., min_length=3, max_length=250)
    landmark: str = Field("", max_length=120)


class ResetPinPayload(BaseModel):
    phone: str = Field(..., min_length=8, max_length=20)


@app.post("/api/customer/auth")
async def customer_auth(payload: CustomerAuthPayload, request: Request, response: Response) -> dict[str, Any]:
    ip = _get_client_ip(request)
    norm_phone = db.normalize_phone(payload.phone)
    now = time.time()
    phone_key = f"{ip}:{norm_phone}"
    ip_key = f"{ip}:*"

    if len(_prune_rate_bucket(_CUSTOMER_FAILED_LOGINS, phone_key, 300, now)) >= 8:
        raise HTTPException(
            status_code=429,
            detail="Bahut zyada galat PIN attempts. Kripya 5 minute baad try karein ya 8687764310 par call karein.",
        )
    if len(_prune_rate_bucket(_CUSTOMER_FAILED_LOGINS, ip_key, 300, now)) >= 20:
        raise HTTPException(
            status_code=429,
            detail="Bahut zyada requests aa rahi hain. Kripya 5 minute baad try karein.",
        )

    try:
        portal = db.register_or_login_customer(
            phone=payload.phone,
            pin=payload.pin,
            name=payload.name,
            address=payload.address,
            landmark=payload.landmark,
            source=payload.ad_source,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except PermissionError as exc:
        _record_rate_hit(_CUSTOMER_FAILED_LOGINS, phone_key, 300, now)
        _record_rate_hit(_CUSTOMER_FAILED_LOGINS, ip_key, 300, now)
        raise HTTPException(status_code=401, detail=str(exc))

    _CUSTOMER_FAILED_LOGINS.pop(phone_key, None)
    _set_customer_cookie(response, portal["customer"]["phone"], request)
    return {"ok": True, **portal}


@app.get("/api/customer/me")
async def customer_me(request: Request) -> dict[str, Any]:
    phone = _verify_customer_session(request.cookies.get(app_config.CUSTOMER_COOKIE_NAME))
    if not phone:
        return {"authenticated": False}
    portal = db.get_customer_portal(phone)
    if not portal:
        return {"authenticated": False}
    return {"authenticated": True, **portal}


@app.post("/api/customer/profile")
async def customer_update_profile(payload: CustomerProfilePayload, request: Request) -> dict[str, Any]:
    phone = _verify_customer_session(request.cookies.get(app_config.CUSTOMER_COOKIE_NAME))
    if not phone:
        raise HTTPException(status_code=401, detail="Login required")
    portal = db.update_customer_profile(phone, payload.name, payload.address, payload.landmark)
    if not portal:
        raise HTTPException(status_code=404, detail="Account not found")
    return {"ok": True, **portal}


@app.post("/api/customer/logout")
async def customer_logout(request: Request, response: Response) -> dict[str, bool]:
    response.delete_cookie(
        app_config.CUSTOMER_COOKIE_NAME,
        httponly=True,
        samesite="lax",
        secure=_is_https_request(request),
    )
    return {"ok": True}


@app.post("/api/admin/customers/reset-pin")
async def admin_reset_customer_pin(payload: ResetPinPayload, _: None = Depends(require_admin)) -> dict[str, bool]:
    ok = db.reset_customer_pin(payload.phone)
    return {"ok": ok}


@app.get("/api/coupons/check")
async def coupon_check(code: str = "", phone: str = "") -> dict[str, Any]:
    return db.check_coupon_eligibility(phone=phone, coupon_code=code)


@app.post("/api/track-visit")
async def track_visit(payload: VisitPayload) -> dict[str, bool]:
    db.record_ad_visit(payload.ad_source, payload.utm_campaign)
    return {"ok": True}


@app.post("/api/leads/callback")
async def create_callback_lead(payload: CallbackPayload, request: Request) -> dict[str, Any]:
    norm = db.normalize_phone(payload.phone)
    if len(norm) < 10:
        raise HTTPException(status_code=400, detail="Valid 10-digit mobile number required")

    ip = _get_client_ip(request)
    now = time.time()
    if len(_prune_rate_bucket(_CALLBACK_RATE, ip, 600, now)) >= 6:
        raise HTTPException(
            status_code=429,
            detail="Aapki callback request mil chuki hai. Urgent help ke liye 8687764310 par call karein.",
        )
    _record_rate_hit(_CALLBACK_RATE, ip, 600, now)

    order = db.create_order_record(
        customer_name=payload.customer_name,
        phone=payload.phone,
        address=payload.address or "Callback Request (Gorakhpur)",
        order_type="callback",
        items=[],
        notes=payload.notes or "Requested quick callback & free delivery info",
        ad_source=payload.ad_source,
        utm_campaign=payload.utm_campaign,
        course_days=payload.course_days,
    )
    await notify.send_telegram_alert(
        f"New Callback Lead ({order['order_code']})\n"
        f"Name: {order['customer_name']}\n"
        f"Phone: {order['phone']}\n"
        f"Area: {order['address']}\n"
        f"Ad Source: {order['ad_source']}"
    )
    return {"ok": True, "order": order}


@app.post("/api/orders")
async def create_order(
    request: Request,
    customer_name: str = Form(..., min_length=2, max_length=100),
    phone: str = Form(..., min_length=8, max_length=20),
    address: str = Form(..., min_length=3, max_length=250),
    landmark: str = Form(""),
    order_type: str = Form("cart"),
    payment_method: str = Form("UPI / Cash on Delivery"),
    items_json: str = Form("[]"),
    notes: str = Form(""),
    ad_source: str = Form("direct"),
    utm_campaign: str = Form(""),
    course_days: int = Form(0),
    coupon_code: str = Form(""),
    customer_pin: str = Form(""),
    rx_file: UploadFile | None = File(None),
    response: Response = None,  # type: ignore[assignment]
) -> dict[str, Any]:
    if len(db.normalize_phone(phone)) < 10:
        raise HTTPException(status_code=400, detail="Valid 10-digit mobile number required")

    ip = _get_client_ip(request)
    now = time.time()
    if len(_prune_rate_bucket(_ORDER_RATE, ip, 600, now)) >= 12:
        raise HTTPException(
            status_code=429,
            detail="Bahut zyada orders aa gaye hain. Urgent order ke liye 8687764310 par WhatsApp ya call karein.",
        )
    _record_rate_hit(_ORDER_RATE, ip, 600, now)

    if order_type not in {"cart", "prescription"}:
        raise HTTPException(status_code=400, detail="Invalid order type")

    try:
        items = json.loads(items_json) if items_json else []
        if not isinstance(items, list):
            items = []
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid cart items payload")

    if order_type == "cart" and not items:
        raise HTTPException(status_code=400, detail="Cart is empty")

    rx_filename = ""
    if rx_file and rx_file.filename:
        rx_filename = await _save_rx_upload(rx_file)

    try:
        order = db.create_order_record(
            customer_name=customer_name,
            phone=phone,
            address=address,
            landmark=landmark,
            order_type=order_type,
            items=items,
            payment_method=payment_method,
            rx_filename=rx_filename,
            notes=notes,
            ad_source=ad_source,
            utm_campaign=utm_campaign,
            course_days=max(0, min(90, int(course_days))),
            coupon_code=coupon_code,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    # Optional: auto-register/sign-in customer account if a 4-6 digit PIN was supplied during checkout
    clean_pin = re.sub(r"\D+", "", customer_pin or "")
    if response is not None and 4 <= len(clean_pin) <= 6:
        try:
            db.register_or_login_customer(
                phone=phone,
                pin=clean_pin,
                name=customer_name,
                address=address,
                landmark=landmark,
                source=ad_source,
            )
            _set_customer_cookie(response, order["phone"], request)
        except Exception:
            pass
    if order_type == "cart" and not order["items"]:
        raise HTTPException(status_code=400, detail="No valid medicines found in cart")

    whatsapp_url = _build_whatsapp_link(order)
    lines = [
        f"🛒 NEW {order_type.upper()} ORDER ({order['order_code']})",
        f"Customer: {order['customer_name']}",
        f"Phone: {order['phone']}",
        f"Address: {order['address']}",
        f"Payment: {payment_method}",
        f"Source: {order['ad_source'].upper()}",
    ]
    item_photos: list[Path] = []
    if order.get("items"):
        lines.append("")
        lines.append("📦 ORDERED ITEMS:")
        for idx, it in enumerate(order["items"], 1):
            rx_tag = " [Rx]" if it.get("rx") else ""
            lines.append(f"{idx}. {it['name']}{rx_tag}")
            meta = " • ".join(x for x in [it.get("pack", ""), it.get("brand", "")] if x)
            if meta:
                lines.append(f"   {meta}")
            mrp_v = float(it.get("mrp") or 0)
            price_v = float(it.get("price") or 0)
            qty_v = int(it.get("qty") or 1)
            line_v = float(it.get("lineTotal") or (price_v * qty_v))
            disc_txt = f" ({round(((mrp_v - price_v) / mrp_v) * 100)}% OFF)" if mrp_v > price_v else ""
            mrp_txt = f"MRP ₹{int(mrp_v)} | " if mrp_v > 0 else ""
            lines.append(f"   {mrp_txt}Rate ₹{int(price_v)}{disc_txt} × {qty_v} = ₹{int(line_v)}")
            cand = app_config.BASE_DIR / "images" / "products" / f"{it.get('id', '')}.jpg"
            if cand.is_file() and cand not in item_photos:
                item_photos.append(cand)
        lines.append("")
        lines.append(f"Subtotal: ₹{int(order['subtotal'])}")
    if order.get("coupon_code"):
        lines.append(f"Coupon ({order['coupon_code']}): −₹{int(order['coupon_discount'])}")
    lines.append("Delivery: FREE")
    lines.append(f"💰 TOTAL PAYABLE: ₹{int(order['total'])}")
    if notes.strip():
        lines.append(f"Note: {notes.strip()}")
    if order.get("refill_due_date"):
        lines.append(f"🔔 Day-28 Refill Due: {order['refill_due_date']}")
    lines.append("Admin CRM: https://kanha-medical-store.onrender.com/admin")

    alert_text = "\n".join(lines)

    async def _dispatch_tg() -> None:
        try:
            if rx_filename:
                await notify.send_telegram_photo(app_config.UPLOAD_DIR / rx_filename, caption=alert_text)
            else:
                await notify.send_telegram_alert(alert_text)
                if item_photos:
                    await notify.send_telegram_media_group(
                        item_photos,
                        caption=f"Product photos for Order {order['order_code']} ({order['customer_name']})",
                    )
        except Exception:
            pass

    asyncio.create_task(_dispatch_tg())
    return {"ok": True, "order": order, "whatsappUrl": whatsapp_url}


# ---------- Protected Owner Admin Routes ----------
@app.get("/api/admin/session")
async def admin_session(request: Request) -> dict[str, bool]:
    return {"authenticated": _verify_session(request.cookies.get(app_config.ADMIN_COOKIE_NAME))}


@app.post("/api/admin/login")
async def admin_login(payload: LoginPayload, request: Request, response: Response) -> dict[str, bool]:
    ip = _get_client_ip(request)
    now = time.time()
    attempts = _prune_rate_bucket(_FAILED_LOGINS, ip, 60, now)
    if len(attempts) >= 6:
        raise HTTPException(status_code=429, detail="Too many attempts. Wait 60 seconds.")

    if not hmac.compare_digest(payload.pin.strip(), app_config.ADMIN_PIN):
        _record_rate_hit(_FAILED_LOGINS, ip, 60, now)
        raise HTTPException(status_code=401, detail="Galat Admin PIN")

    _FAILED_LOGINS.pop(ip, None)
    exp = int(now + 12 * 3600)
    response.set_cookie(
        key=app_config.ADMIN_COOKIE_NAME,
        value=_sign_session(exp),
        httponly=True,
        samesite="lax",
        secure=_is_https_request(request),
        max_age=12 * 3600,
    )
    return {"ok": True}


@app.post("/api/admin/logout")
async def admin_logout(request: Request, response: Response) -> dict[str, bool]:
    response.delete_cookie(
        app_config.ADMIN_COOKIE_NAME,
        httponly=True,
        samesite="lax",
        secure=_is_https_request(request),
    )
    return {"ok": True}


@app.get("/api/admin/dashboard")
async def admin_dashboard(_: None = Depends(require_admin)) -> dict[str, Any]:
    data = db.get_dashboard_data()
    data["store"] = app_config.STORE_META
    data["categories"] = [c["id"] for c in app_config.CATEGORIES]
    return data


@app.post("/api/admin/walkin")
async def admin_add_walkin(payload: WalkInPayload, _: None = Depends(require_admin)) -> dict[str, Any]:
    if len(db.normalize_phone(payload.phone)) < 10:
        raise HTTPException(status_code=400, detail="Valid 10-digit mobile number required")

    order = db.create_order_record(
        customer_name=payload.customer_name,
        phone=payload.phone,
        address=payload.address,
        order_type="walkin",
        items=[{"name": payload.medicines_note, "qty": 1, "lineTotal": payload.total}],
        payment_method="Counter Cash / UPI",
        notes=payload.medicines_note,
        ad_source="walkin",
        course_days=payload.course_days,
        manual_total=payload.total,
    )
    return {"ok": True, "order": order}


@app.patch("/api/admin/orders/{order_id}")
async def admin_patch_order(
    order_id: int,
    payload: OrderPatchPayload,
    _: None = Depends(require_admin),
) -> dict[str, Any]:
    if payload.order_status is not None and payload.order_status not in ALLOWED_ORDER_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid order_status")
    if payload.refill_status is not None and payload.refill_status not in ALLOWED_REFILL_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid refill_status")

    updated = db.update_order_fields(
        order_id,
        order_status=payload.order_status,
        refill_status=payload.refill_status,
        course_days=payload.course_days,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"ok": True, "order": updated}


@app.post("/api/admin/medicines")
async def admin_save_medicine(payload: MedicinePayload, _: None = Depends(require_admin)) -> dict[str, Any]:
    if payload.price > payload.mrp:
        raise HTTPException(status_code=400, detail="Selling price cannot exceed MRP")
    med = db.upsert_medicine(
        med_id=payload.id,
        name=payload.name,
        composition=payload.composition,
        brand=payload.brand,
        category=payload.category,
        pack=payload.pack,
        mrp=payload.mrp,
        price=payload.price,
        rx=payload.rx,
        in_stock=payload.in_stock,
    )
    return {"ok": True, "medicine": med}


@app.get("/api/admin/uploads/{filename}")
async def admin_view_upload(filename: str, _: None = Depends(require_admin)) -> FileResponse:
    if not SAFE_UPLOAD_RE.match(filename):
        raise HTTPException(status_code=404, detail="File not found")
    target = (app_config.UPLOAD_DIR / filename).resolve()
    if not target.is_file() or target.parent != app_config.UPLOAD_DIR.resolve():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(target)


# Mount static asset folders explicitly (never expose data/ or tests/)
app.mount("/css", StaticFiles(directory=BASE_DIR / "css"), name="css")
app.mount("/js", StaticFiles(directory=BASE_DIR / "js"), name="js")
app.mount("/images", StaticFiles(directory=BASE_DIR / "images"), name="images")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host="0.0.0.0",
        port=int(os.getenv("PORT", "8095")),
    )
