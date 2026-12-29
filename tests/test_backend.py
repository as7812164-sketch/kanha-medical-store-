"""Backend API, Security, Upload, and Day-28 Refill Engine Tests."""
from __future__ import annotations

import json
import sys
from datetime import timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import app_config
import db
import server


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    test_db = tmp_path / "test_kanha.db"
    test_uploads = tmp_path / "uploads"
    monkeypatch.setattr(app_config, "DB_PATH", test_db)
    monkeypatch.setattr(app_config, "UPLOAD_DIR", test_uploads)
    monkeypatch.setattr(app_config, "ADMIN_PIN", "4310")
    monkeypatch.setattr(app_config, "SESSION_SECRET", "test-secret-key-for-pytest")
    server._FAILED_LOGINS.clear()
    server._CUSTOMER_FAILED_LOGINS.clear()
    server._ORDER_RATE.clear()
    server._CALLBACK_RATE.clear()

    with TestClient(server.app) as c:
        yield c


def test_store_info_and_health(client: TestClient):
    r_health = client.get("/api/health")
    assert r_health.status_code == 200
    assert r_health.json()["ok"] is True

    r_info = client.get("/api/store-info")
    assert r_info.status_code == 200
    data = r_info.json()
    assert "Near True Value Automobiles" in data["store"]["address"]
    assert data["store"]["whatsappNumber"] == "918687764310"
    assert data["store"]["delivery"]["radiusKm"] == 10
    assert data["store"]["delivery"]["fee"] == 0
    assert len(data["categories"]) == 10
    assert len(data["medicines"]) == 48
    assert len(data["bestSellerIds"]) == 12
    assert len(data["store"]["promoSlides"]) == 4


def test_callback_lead_with_instagram_utm(client: TestClient):
    client.post("/api/track-visit", json={"ad_source": "instagram", "utm_campaign": "gkp_10km"})
    resp = client.post(
        "/api/leads/callback",
        json={
            "customer_name": "Rohan Verma",
            "phone": "+91 98765 00112",
            "address": "Rapti Nagar Phase 4",
            "course_days": 30,
            "ad_source": "instagram",
            "utm_campaign": "gkp_10km",
        },
    )
    assert resp.status_code == 200
    order = resp.json()["order"]
    assert order["phone"] == "9876500112"
    assert order["ad_source"] == "instagram"
    assert order["refill_status"] == "scheduled"
    expected_due = (db.now_ist() + timedelta(days=28)).strftime("%Y-%m-%d")
    assert order["refill_due_date"] == expected_due


def test_cart_order_server_price_integrity_and_day28(client: TestClient):
    resp = client.post(
        "/api/orders",
        data={
            "customer_name": "Suman Devi",
            "phone": "9988776655",
            "address": "Sports College Road",
            "order_type": "cart",
            "items_json": json.dumps([{"id": "med-dolo-650", "qty": 2, "price": 1}]),  # spoofed client price ignored
            "course_days": "30",
            "ad_source": "google",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["order"]["subtotal"] == 68.0  # Dolo 650 is ₹34 (Flat 15% OFF) x 2
    assert body["order"]["delivery_fee"] == 0.0
    assert body["order"]["total"] == 68.0
    assert body["order"]["ad_source"] == "google"
    assert body["order"]["refill_status"] == "scheduled"
    assert "918687764310" in body["whatsappUrl"]


def test_prescription_upload_security_and_protected_access(client: TestClient):
    # Spoofed executable disguised as .jpg must fail magic-byte validation
    bad = client.post(
        "/api/orders",
        data={"customer_name": "Test User", "phone": "9123456789", "address": "Gkp", "order_type": "prescription"},
        files={"rx_file": ("fake.jpg", b"<script>alert(1)</script>", "image/jpeg")},
    )
    assert bad.status_code == 400

    # Valid minimal PNG signature succeeds
    png_bytes = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
    ok = client.post(
        "/api/orders",
        data={"customer_name": "Amit Tiwari", "phone": "9123456789", "address": "Medical Road", "order_type": "prescription"},
        files={"rx_file": ("parcha.png", png_bytes, "image/png")},
    )
    assert ok.status_code == 200
    rx_name = ok.json()["order"]["rx_filename"]
    assert rx_name.startswith("rx_") and rx_name.endswith(".png")

    # Unauthenticated access to private upload must return 401
    unauth = client.get(f"/api/admin/uploads/{rx_name}")
    assert unauth.status_code == 401

    # Wrong PIN fails, right PIN unlocks upload viewing
    assert client.post("/api/admin/login", json={"pin": "0000"}).status_code == 401
    assert client.post("/api/admin/login", json={"pin": "4310"}).status_code == 200
    authed_file = client.get(f"/api/admin/uploads/{rx_name}")
    assert authed_file.status_code == 200
    assert authed_file.content == png_bytes


def test_admin_walkin_day28_queue_and_medicine_crud(client: TestClient):
    assert client.post("/api/admin/login", json={"pin": "4310"}).status_code == 200

    # Add walk-in counter customer with 30-day course
    wi = client.post(
        "/api/admin/walkin",
        json={
            "customer_name": "Rajesh Gupta",
            "phone": "9839011223",
            "address": "Counter Walk-In",
            "medicines_note": "Telma 40 + Glycomet 500",
            "total": 450,
            "course_days": 30,
        },
    )
    assert wi.status_code == 200
    order_id = wi.json()["order"]["id"]

    # Backdate refill_due_date to today IST so it appears in Due Today queue immediately
    conn = db.get_conn()
    try:
        conn.execute("UPDATE orders SET refill_due_date = ? WHERE id = ?", (db.today_ist_str(), order_id))
        conn.commit()
    finally:
        conn.close()

    dash = client.get("/api/admin/dashboard").json()
    assert dash["stats"]["dueRefillsNow"] == 1
    assert dash["refills"][0]["urgency"] == "due_today"
    assert dash["refills"][0]["customerName"] == "Rajesh Gupta"

    # Mark refill completed
    patch = client.patch(f"/api/admin/orders/{order_id}", json={"refill_status": "completed"})
    assert patch.status_code == 200
    assert patch.json()["order"]["refillStatus"] == "completed"

    # Add new medicine from admin
    med_resp = client.post(
        "/api/admin/medicines",
        json={
            "name": "Concor 5 Tablet",
            "composition": "Bisoprolol 5 mg",
            "brand": "Merck",
            "category": "Senior Care",
            "pack": "Strip of 10",
            "mrp": 110,
            "price": 95,
            "rx": True,
            "in_stock": True,
        },
    )
    assert med_resp.status_code == 200
    store_meds = client.get("/api/store-info").json()["medicines"]
    assert any(m["name"] == "Concor 5 Tablet" for m in store_meds)


def test_studio_images_and_css_served(client: TestClient):
    for name in [
        "banner-winter.jpg",
        "prod-medicines.jpg",
        "prod-winter.jpg",
        "prod-baby.jpg",
        "prod-personal.jpg",
        "prod-wellness.jpg",
        "prod-ayurveda.jpg",
        "prod-senior.jpg",
        "prod-nutrition.jpg",
        "prod-devices.jpg",
        "prod-bp-machine.jpg",
        "slide-winter-baby.png",
        "slide-chyawanprash-honey.png",
        "slide-diapers-himalaya.png",
        "owner-akash.jpg",
        "store-interior.jpg",
        "store-front.jpg",
        "cat-medicines.jpg",
        "cat-surgical.jpg",
        "hero-slide-welcome18.png",
        "hero-slide-surgical.png",
    ]:
        r = client.get(f"/images/{name}")
        assert r.status_code == 200, f"Missing image {name}"
        assert len(r.content) > 1000


def test_search_246k_and_order_reference_medicine(client: TestClient):
    # Ensure reference DB exists
    import build_ref_db
    build_ref_db.build_reference_db(force=False)

    # Search Glycomet GP 1 (space instead of hyphen in CSV)
    r_gly = client.get("/api/medicines/search", params={"q": "Glycomet GP 1", "limit": 8})
    assert r_gly.status_code == 200
    gly_data = r_gly.json()
    assert any("Glycomet-GP 1" in item["name"] for item in gly_data["refResults"])

    # Search Telma -> finds both Store Telma 40 and reference variants (Telma H, Telma 20, Telma-AM)
    r_tel = client.get("/api/medicines/search", params={"q": "Telma", "limit": 10})
    assert r_tel.status_code == 200
    tel_data = r_tel.json()
    assert any("Telma 40" in item["name"] for item in tel_data["storeResults"])
    assert len(tel_data["refResults"]) >= 3

    # Search Pantosec -> finds Store Pantosec-D SR Capsule + reference catalog variants
    r_pan = client.get("/api/medicines/search", params={"q": "Pantosec", "limit": 8})
    assert r_pan.status_code == 200
    pan_data = r_pan.json()
    assert any("Pantosec-D" in item["name"] for item in pan_data["storeResults"])
    assert len(pan_data["refResults"]) >= 1

    # View detail + same-salt substitutes of Glycomet-GP 1
    gly_item = next(item for item in gly_data["refResults"] if "Glycomet-GP 1" in item["name"])
    r_det = client.get(f"/api/medicines/detail/{gly_item['id']}")
    assert r_det.status_code == 200
    det = r_det.json()
    assert "Glimepiride" in det["composition"]
    assert isinstance(det.get("substitutes"), list)

    # Order reference item directly in Cart with 30-day reminder
    r_ord = client.post(
        "/api/orders",
        data={
            "customer_name": "Karan Singh",
            "phone": "9415012345",
            "address": "Sports College Road",
            "order_type": "cart",
            "items_json": json.dumps([{"id": gly_item["id"], "qty": 2, "price": 1}]),
            "course_days": "30",
        },
    )
    assert r_ord.status_code == 200
    ord_data = r_ord.json()["order"]
    assert ord_data["items"][0]["name"] == gly_item["name"]
    assert ord_data["total"] == round(gly_item["price"] * 2, 2)
    assert ord_data["refill_status"] == "scheduled"


def test_welcome18_coupon_discount(client: TestClient):
    # 1. Mixed cart: 2x Augmentin 625 (MRP 223, store 190 -> 15% OFF) + 1x Surgical Kit (MRP 200, store 140 -> 30% OFF)
    # Under non-stacking MRP shift: Augmentin shifts 190 -> round(223*0.82)=183 (-14 total), Surgical stays 140 (0 extra).
    r = client.post(
        "/api/orders",
        data={
            "customer_name": "Priya Verma",
            "phone": "9415098765",
            "address": "Sports College Road, Gorakhpur",
            "order_type": "cart",
            "items_json": json.dumps([
                {"id": "med-augmentin-625", "qty": 2, "price": 1},
                {"id": "surg-dressing-kit", "qty": 1, "price": 1},
            ]),
            "coupon_code": "WELCOME18",
        },
    )
    assert r.status_code == 200
    ord_data = r.json()["order"]
    assert ord_data["subtotal"] == 520.0
    assert ord_data["coupon_code"] == "WELCOME18"
    assert ord_data["coupon_discount"] == 14.0
    assert ord_data["total"] == 506.0

    # 2. Check eligibility API rejects already-used phone number
    chk = client.get("/api/coupons/check", params={"code": "WELCOME18", "phone": "9415098765"})
    assert chk.status_code == 200
    assert chk.json()["valid"] is False

    # 3. Second order with same phone + WELCOME18 must be blocked (HTTP 400)
    r_dup = client.post(
        "/api/orders",
        data={
            "customer_name": "Priya Verma",
            "phone": "9415098765",
            "address": "Sports College Road, Gorakhpur",
            "order_type": "cart",
            "items_json": json.dumps([{"id": "med-dolo-650", "qty": 1}]),
            "coupon_code": "WELCOME18",
        },
    )
    assert r_dup.status_code == 400
    assert "WELCOME18" in r_dup.json()["detail"]

    # 4. Same phone WITHOUT coupon succeeds cleanly at normal Flat 15% OFF
    r_ok2 = client.post(
        "/api/orders",
        data={
            "customer_name": "Priya Verma",
            "phone": "9415098765",
            "address": "Sports College Road, Gorakhpur",
            "order_type": "cart",
            "items_json": json.dumps([{"id": "med-dolo-650", "qty": 1}]),
        },
    )
    assert r_ok2.status_code == 200
    assert r_ok2.json()["order"]["total"] == 34.0


def test_customer_phone_pin_account_and_cross_device_history(client: TestClient):
    # 1. Create account with phone + 4-digit PIN + landmark
    r_auth = client.post(
        "/api/customer/auth",
        json={
            "phone": "9876543210",
            "pin": "4321",
            "name": "Ramesh Yadav",
            "address": "Bhagwanpur, Gorakhpur",
            "landmark": "Near Shiv Mandir",
        },
    )
    assert r_auth.status_code == 200
    assert r_auth.json()["isNew"] is True
    assert r_auth.json()["customer"]["landmark"] == "Near Shiv Mandir"

    # 2. Place a medicine order under that account
    r_ord = client.post(
        "/api/orders",
        data={
            "customer_name": "Ramesh Yadav",
            "phone": "9876543210",
            "address": "Bhagwanpur, Gorakhpur",
            "landmark": "Near Shiv Mandir",
            "order_type": "cart",
            "items_json": json.dumps([
                {"id": "med-dolo-650", "qty": 2},
                {"id": "sen-telma-40", "qty": 1},
            ]),
        },
    )
    assert r_ord.status_code == 200

    # 3. Wrong PIN must be blocked (HTTP 401 privacy protection)
    r_bad = client.post("/api/customer/auth", json={"phone": "9876543210", "pin": "9999"})
    assert r_bad.status_code == 401

    # 4. Logout then log back in (simulates switching to a new phone)
    client.post("/api/customer/logout")
    assert client.get("/api/customer/me").json()["authenticated"] is False

    r_login = client.post("/api/customer/auth", json={"phone": "9876543210", "pin": "4321"})
    assert r_login.status_code == 200
    assert r_login.json()["isNew"] is False

    me = client.get("/api/customer/me").json()
    assert me["authenticated"] is True
    assert me["customer"]["landmark"] == "Near Shiv Mandir"
    assert me["customer"]["totalOrders"] == 1
    assert me["customer"]["welcome18Available"] is False
    ordered_names = [it["name"] for it in me["orders"][0]["items"]]
    assert "Dolo 650 Tablet" in ordered_names
    assert "Telma 40 Tablet" in ordered_names

    # 5. Update address/landmark
    r_upd = client.post(
        "/api/customer/profile",
        json={"name": "Ramesh Kumar Yadav", "address": "Sports College Rd", "landmark": "Near Gate 2"},
    )
    assert r_upd.status_code == 200
    assert r_upd.json()["customer"]["landmark"] == "Near Gate 2"


def test_security_hardening_headers_docs_and_rate_limits(client: TestClient):
    # 1. Public API documentation endpoints must be disabled (404)
    assert client.get("/docs").status_code == 404
    assert client.get("/redoc").status_code == 404
    assert client.get("/openapi.json").status_code == 404

    # 2. Security headers on storefront and admin
    r_home = client.get("/", headers={"X-Forwarded-Proto": "https"})
    assert r_home.status_code == 200
    assert r_home.headers.get("x-content-type-options") == "nosniff"
    assert r_home.headers.get("x-frame-options") == "DENY"
    assert r_home.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert "camera=(self)" in r_home.headers.get("permissions-policy", "")
    assert "max-age=31536000" in r_home.headers.get("strict-transport-security", "")

    r_adm = client.get("/admin")
    assert r_adm.status_code == 200
    assert "no-store" in r_adm.headers.get("cache-control", "")
    assert "noindex" in r_adm.headers.get("x-robots-tag", "")

    # 3. Customer auth sets Secure cookie on HTTPS proxy & rate-limits brute force
    r_new = client.post(
        "/api/customer/auth",
        json={"phone": "9800011122", "pin": "5678", "name": "Sec Test", "address": "Gkp"},
        headers={"X-Forwarded-Proto": "https"},
    )
    assert r_new.status_code == 200
    assert "secure" in r_new.headers.get("set-cookie", "").lower()

    for _ in range(8):
        bad = client.post(
            "/api/customer/auth",
            json={"phone": "9800011122", "pin": "0000"},
            headers={"X-Forwarded-For": "203.0.113.55"},
        )
        assert bad.status_code == 401

    blocked = client.post(
        "/api/customer/auth",
        json={"phone": "9800011122", "pin": "0000"},
        headers={"X-Forwarded-For": "203.0.113.55"},
    )
    assert blocked.status_code == 429

    # Different real customer on another IP is completely unaffected
    r_other = client.post(
        "/api/customer/auth",
        json={"phone": "9800011122", "pin": "5678"},
        headers={"X-Forwarded-For": "198.51.100.12"},
    )
    assert r_other.status_code == 200
