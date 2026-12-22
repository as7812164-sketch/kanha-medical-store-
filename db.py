"""SQLite data layer and 28-day refill engine for Kanha Medical Store."""
from __future__ import annotations

import hashlib
import hmac
import json
import re
import secrets
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import app_config
import build_ref_db


def now_ist() -> datetime:
    return datetime.now(app_config.IST)


def iso_now() -> str:
    return now_ist().strftime("%Y-%m-%d %H:%M:%S")


def today_ist_str() -> str:
    return now_ist().strftime("%Y-%m-%d")


def normalize_phone(phone: str) -> str:
    digits = re.sub(r"\D+", "", phone or "")
    if len(digits) > 10 and digits.startswith("91"):
        digits = digits[-10:]
    elif len(digits) > 10 and digits.startswith("0"):
        digits = digits[-10:]
    return digits


def compute_refill_due_date(course_days: int, start_dt: datetime | None = None) -> tuple[str | None, str]:
    """Return (YYYY-MM-DD, refill_status). For 30-day courses, alerts on Day 28."""
    if course_days <= 0:
        return None, "none"
    base = start_dt or now_ist()
    offset_days = app_config.STORE_META["refillReminderDays"] if course_days == 30 else max(1, course_days - 2)
    due = (base + timedelta(days=offset_days)).strftime("%Y-%m-%d")
    return due, "scheduled"


def is_pg(db_path: Path | None = None) -> bool:
    """Use PostgreSQL when DATABASE_URL is configured and no explicit local SQLite override is passed."""
    if db_path is not None:
        return False
    return app_config.DATABASE_URL.startswith(("postgres://", "postgresql://"))


class _ConnAdapter:
    """Thin adapter exposing a uniform execute/executemany/insert_id interface for SQLite and PostgreSQL."""

    def __init__(self, raw_conn: Any, pg: bool) -> None:
        self._conn = raw_conn
        self.pg = pg

    def _sql(self, query: str) -> str:
        return query.replace("?", "%s") if self.pg else query

    def execute(self, query: str, params: Any = None) -> Any:
        q = self._sql(query)
        if self.pg:
            cur = self._conn.cursor()
            cur.execute(q, params or ())
            return cur
        return self._conn.execute(q, params or ())

    def executemany(self, query: str, seq_params: list[Any]) -> Any:
        q = self._sql(query)
        if self.pg:
            cur = self._conn.cursor()
            cur.executemany(q, seq_params)
            return cur
        return self._conn.executemany(q, seq_params)

    def executescript(self, script: str) -> None:
        if self.pg:
            cur = self._conn.cursor()
            for stmt in script.split(";"):
                if stmt.strip():
                    cur.execute(stmt)
        else:
            self._conn.executescript(script)

    def insert_returning_id(self, query: str, params: tuple[Any, ...]) -> int:
        if self.pg:
            cur = self._conn.cursor()
            cur.execute(self._sql(query) + " RETURNING id", params)
            row = cur.fetchone()
            return int(row["id"])
        cur = self._conn.execute(query, params)
        return int(cur.lastrowid)

    def commit(self) -> None:
        self._conn.commit()

    def close(self) -> None:
        self._conn.close()


SEED_ORDER = {m[0]: idx for idx, m in enumerate(app_config.SEED_MEDICINES)}


def get_conn(db_path: Path | None = None) -> _ConnAdapter:
    if is_pg(db_path):
        import psycopg
        from psycopg.rows import dict_row

        raw = psycopg.connect(app_config.DATABASE_URL, row_factory=dict_row)
        return _ConnAdapter(raw, pg=True)

    target = db_path or app_config.DB_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    raw = sqlite3.connect(str(target), check_same_thread=False)
    raw.row_factory = sqlite3.Row
    raw.execute("PRAGMA journal_mode=WAL;")
    raw.execute("PRAGMA foreign_keys=ON;")
    return _ConnAdapter(raw, pg=False)


def init_db(db_path: Path | None = None) -> None:
    conn = get_conn(db_path)
    try:
        if conn.pg:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS medicines (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    composition TEXT NOT NULL DEFAULT '',
                    brand TEXT NOT NULL DEFAULT '',
                    category TEXT NOT NULL,
                    pack TEXT NOT NULL DEFAULT '',
                    mrp DOUBLE PRECISION NOT NULL,
                    price DOUBLE PRECISION NOT NULL,
                    rx INTEGER NOT NULL DEFAULT 0,
                    in_stock INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS customers (
                    id SERIAL PRIMARY KEY,
                    name TEXT NOT NULL,
                    phone TEXT NOT NULL UNIQUE,
                    address TEXT NOT NULL DEFAULT '',
                    source TEXT NOT NULL DEFAULT 'direct',
                    notes TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS orders (
                    id SERIAL PRIMARY KEY,
                    order_code TEXT NOT NULL UNIQUE,
                    customer_id INTEGER NOT NULL REFERENCES customers(id),
                    customer_name TEXT NOT NULL,
                    phone TEXT NOT NULL,
                    address TEXT NOT NULL DEFAULT '',
                    order_type TEXT NOT NULL,
                    items_json TEXT NOT NULL DEFAULT '[]',
                    subtotal DOUBLE PRECISION NOT NULL DEFAULT 0,
                    delivery_fee DOUBLE PRECISION NOT NULL DEFAULT 0,
                    total DOUBLE PRECISION NOT NULL DEFAULT 0,
                    payment_method TEXT NOT NULL DEFAULT 'UPI / Cash on Delivery',
                    rx_filename TEXT NOT NULL DEFAULT '',
                    notes TEXT NOT NULL DEFAULT '',
                    ad_source TEXT NOT NULL DEFAULT 'direct',
                    utm_campaign TEXT NOT NULL DEFAULT '',
                    course_days INTEGER NOT NULL DEFAULT 0,
                    refill_due_date TEXT,
                    refill_status TEXT NOT NULL DEFAULT 'none',
                    order_status TEXT NOT NULL DEFAULT 'new',
                    last_reminded_date TEXT NOT NULL DEFAULT '',
                    coupon_code TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS ad_visits (
                    id SERIAL PRIMARY KEY,
                    ad_source TEXT NOT NULL,
                    utm_campaign TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_orders_refill ON orders(refill_status, refill_due_date);
                CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
                ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_code TEXT NOT NULL DEFAULT '';
                ALTER TABLE customers ADD COLUMN IF NOT EXISTS landmark TEXT NOT NULL DEFAULT '';
                ALTER TABLE customers ADD COLUMN IF NOT EXISTS pin_hash TEXT NOT NULL DEFAULT '';
                """
            )
            now = iso_now()
            conn.executemany(
                """
                INSERT INTO medicines (id, name, composition, brand, category, pack, mrp, price, rx, in_stock, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
                ON CONFLICT (id) DO NOTHING
                """,
                [(*m, now) for m in app_config.SEED_MEDICINES],
            )
            conn.commit()
            return

        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS medicines (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                composition TEXT NOT NULL DEFAULT '',
                brand TEXT NOT NULL DEFAULT '',
                category TEXT NOT NULL,
                pack TEXT NOT NULL DEFAULT '',
                mrp REAL NOT NULL,
                price REAL NOT NULL,
                rx INTEGER NOT NULL DEFAULT 0,
                in_stock INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS customers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                phone TEXT NOT NULL UNIQUE,
                address TEXT NOT NULL DEFAULT '',
                source TEXT NOT NULL DEFAULT 'direct',
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_code TEXT NOT NULL UNIQUE,
                customer_id INTEGER NOT NULL,
                customer_name TEXT NOT NULL,
                phone TEXT NOT NULL,
                address TEXT NOT NULL DEFAULT '',
                order_type TEXT NOT NULL,
                items_json TEXT NOT NULL DEFAULT '[]',
                subtotal REAL NOT NULL DEFAULT 0,
                delivery_fee REAL NOT NULL DEFAULT 0,
                total REAL NOT NULL DEFAULT 0,
                payment_method TEXT NOT NULL DEFAULT 'UPI / Cash on Delivery',
                rx_filename TEXT NOT NULL DEFAULT '',
                notes TEXT NOT NULL DEFAULT '',
                ad_source TEXT NOT NULL DEFAULT 'direct',
                utm_campaign TEXT NOT NULL DEFAULT '',
                course_days INTEGER NOT NULL DEFAULT 0,
                refill_due_date TEXT,
                refill_status TEXT NOT NULL DEFAULT 'none',
                order_status TEXT NOT NULL DEFAULT 'new',
                last_reminded_date TEXT NOT NULL DEFAULT '',
                coupon_code TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                FOREIGN KEY(customer_id) REFERENCES customers(id)
            );

            CREATE TABLE IF NOT EXISTS ad_visits (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ad_source TEXT NOT NULL,
                utm_campaign TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_orders_refill ON orders(refill_status, refill_due_date);
            CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
            """
        )

        # Idempotent migration for existing SQLite databases created before coupon_code/landmark/pin_hash
        existing_cols = {r[1] for r in conn.execute("PRAGMA table_info(orders)").fetchall()}
        if "coupon_code" not in existing_cols:
            conn.execute("ALTER TABLE orders ADD COLUMN coupon_code TEXT NOT NULL DEFAULT ''")
        cust_cols = {r[1] for r in conn.execute("PRAGMA table_info(customers)").fetchall()}
        if "landmark" not in cust_cols:
            conn.execute("ALTER TABLE customers ADD COLUMN landmark TEXT NOT NULL DEFAULT ''")
        if "pin_hash" not in cust_cols:
            conn.execute("ALTER TABLE customers ADD COLUMN pin_hash TEXT NOT NULL DEFAULT ''")

        # Seed initial medicines idempotently so newly added items appear even on existing DBs
        now = iso_now()
        conn.executemany(
            """
            INSERT OR IGNORE INTO medicines (id, name, composition, brand, category, pack, mrp, price, rx, in_stock, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            [(*m, now) for m in app_config.SEED_MEDICINES],
        )
        conn.commit()
    finally:
        conn.close()


def list_medicines(only_in_stock: bool = False, db_path: Path | None = None) -> list[dict[str, Any]]:
    conn = get_conn(db_path)
    try:
        sql = "SELECT * FROM medicines"
        if only_in_stock:
            sql += " WHERE in_stock = 1"
        rows = conn.execute(sql).fetchall()
        rows = sorted(rows, key=lambda r: (SEED_ORDER.get(r["id"], 9999), r["created_at"]))
        return [
            {
                "id": r["id"],
                "name": r["name"],
                "composition": r["composition"],
                "brand": r["brand"],
                "category": r["category"],
                "pack": r["pack"],
                "mrp": float(r["mrp"]),
                "price": float(r["price"]),
                "rx": bool(r["rx"]),
                "inStock": bool(r["in_stock"]),
                "image": (
                    f"images/products/{r['id']}.jpg"
                    if (app_config.BASE_DIR / "images" / "products" / f"{r['id']}.jpg").is_file()
                    else app_config.MEDICINE_IMAGES.get(
                        r["id"],
                        app_config.CATEGORY_IMAGES.get(r["category"], "images/prod-medicines.jpg"),
                    )
                ),
            }
            for r in rows
        ]
    finally:
        conn.close()


def get_medicine_detail(med_id: str, db_path: Path | None = None) -> dict[str, Any] | None:
    """Return full details and same-salt alternatives for either Store or 246k Reference medicines."""
    if med_id.startswith("ref:"):
        return build_ref_db.get_reference_medicine(med_id, sub_limit=6)

    conn = get_conn(db_path)
    try:
        row = conn.execute("SELECT * FROM medicines WHERE id = ?", (med_id,)).fetchone()
        if not row:
            return None
        detail = {
            "id": row["id"],
            "name": row["name"],
            "composition": row["composition"],
            "brand": row["brand"],
            "category": row["category"],
            "pack": row["pack"],
            "mrp": float(row["mrp"]),
            "price": float(row["price"]),
            "rx": bool(row["rx"]),
            "inStock": bool(row["in_stock"]),
            "isReference": False,
            "image": (
                f"images/products/{row['id']}.jpg"
                if (app_config.BASE_DIR / "images" / "products" / f"{row['id']}.jpg").is_file()
                else app_config.MEDICINE_IMAGES.get(
                    row["id"],
                    app_config.CATEGORY_IMAGES.get(row["category"], "images/prod-medicines.jpg"),
                )
            ),
            "substitutes": [],
        }
        salt_tokens = [t for t in re.split(r"[^a-zA-Z0-9]+", row["composition"]) if len(t) >= 4]
        if salt_tokens:
            matches = build_ref_db.search_reference_medicines(salt_tokens[0], limit=6)
            detail["substitutes"] = [m for m in matches if m["name"].lower() != row["name"].lower()][:5]
        return detail
    finally:
        conn.close()


def _hash_pin(pin: str) -> str:
    salt = secrets.token_hex(12)
    dk = hashlib.pbkdf2_hmac("sha256", pin.encode("utf-8"), salt.encode("utf-8"), 60000).hex()
    return f"{salt}${dk}"


def _verify_pin(pin: str, stored_hash: str) -> bool:
    if not stored_hash or "$" not in stored_hash:
        return False
    salt, expected = stored_hash.split("$", 1)
    actual = hashlib.pbkdf2_hmac("sha256", pin.encode("utf-8"), salt.encode("utf-8"), 60000).hex()
    return hmac.compare_digest(actual, expected)


def upsert_customer(
    conn: _ConnAdapter,
    name: str,
    phone: str,
    address: str,
    source: str,
    landmark: str = "",
) -> int:
    norm_phone = normalize_phone(phone) or phone.strip()
    now = iso_now()
    clean_lm = (landmark or "").strip()
    existing = conn.execute("SELECT id, name, address, landmark, source FROM customers WHERE phone = ?", (norm_phone,)).fetchone()
    if existing:
        next_name = name.strip() or existing["name"]
        next_addr = address.strip() or existing["address"]
        next_lm = clean_lm or existing["landmark"]
        conn.execute(
            "UPDATE customers SET name = ?, address = ?, landmark = ?, updated_at = ? WHERE id = ?",
            (next_name, next_addr, next_lm, now, existing["id"]),
        )
        return int(existing["id"])

    return conn.insert_returning_id(
        """
        INSERT INTO customers (name, phone, address, landmark, source, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (name.strip(), norm_phone, address.strip(), clean_lm, source or "direct", now, now),
    )


def get_customer_portal(phone: str, db_path: Path | None = None) -> dict[str, Any] | None:
    norm_phone = normalize_phone(phone)
    if len(norm_phone) < 10:
        return None
    conn = get_conn(db_path)
    try:
        cust = conn.execute("SELECT * FROM customers WHERE phone = ?", (norm_phone,)).fetchone()
        if not cust:
            return None
        rows = conn.execute(
            "SELECT * FROM orders WHERE phone = ? ORDER BY id DESC LIMIT 50",
            (norm_phone,),
        ).fetchall()
        orders = [_row_to_order_dict(r) for r in rows]
        eligible, _ = is_eligible_for_welcome18(conn, norm_phone)
        return {
            "customer": {
                "id": int(cust["id"]),
                "name": cust["name"],
                "phone": cust["phone"],
                "address": cust["address"],
                "landmark": cust["landmark"] or "",
                "source": cust["source"],
                "totalOrders": len(orders),
                "welcome18Available": eligible,
                "hasPin": bool(cust["pin_hash"]),
            },
            "orders": orders,
        }
    finally:
        conn.close()


def register_or_login_customer(
    *,
    phone: str,
    pin: str,
    name: str = "",
    address: str = "",
    landmark: str = "",
    source: str = "direct",
    db_path: Path | None = None,
) -> dict[str, Any]:
    norm_phone = normalize_phone(phone)
    clean_pin = re.sub(r"\D+", "", pin or "")
    if len(norm_phone) < 10:
        raise ValueError("Valid 10-digit mobile number daalein.")
    if len(clean_pin) < 4 or len(clean_pin) > 6:
        raise ValueError("4 se 6 digit ka numeric PIN daalein (e.g. 1234).")

    conn = get_conn(db_path)
    try:
        now = iso_now()
        existing = conn.execute("SELECT * FROM customers WHERE phone = ?", (norm_phone,)).fetchone()
        is_new = False
        if existing and existing["pin_hash"]:
            if not _verify_pin(clean_pin, existing["pin_hash"]):
                raise PermissionError("Galat PIN! Sahi PIN daalein ya store (8687764310) se reset karwayein.")
            if name.strip() or address.strip() or landmark.strip():
                conn.execute(
                    "UPDATE customers SET name = ?, address = ?, landmark = ?, updated_at = ? WHERE id = ?",
                    (
                        name.strip() or existing["name"],
                        address.strip() or existing["address"],
                        landmark.strip() or existing["landmark"] or "",
                        now,
                        existing["id"],
                    ),
                )
        elif existing:
            conn.execute(
                "UPDATE customers SET name = ?, address = ?, landmark = ?, pin_hash = ?, updated_at = ? WHERE id = ?",
                (
                    name.strip() or existing["name"],
                    address.strip() or existing["address"],
                    landmark.strip() or existing["landmark"] or "",
                    _hash_pin(clean_pin),
                    now,
                    existing["id"],
                ),
            )
            is_new = True
        else:
            conn.insert_returning_id(
                """
                INSERT INTO customers (name, phone, address, landmark, pin_hash, source, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    name.strip() or f"Customer {norm_phone[-4:]}",
                    norm_phone,
                    address.strip(),
                    landmark.strip(),
                    _hash_pin(clean_pin),
                    (source or "direct").strip().lower()[:40],
                    now,
                    now,
                ),
            )
            is_new = True
        conn.commit()
    finally:
        conn.close()

    portal = get_customer_portal(norm_phone, db_path=db_path)
    assert portal is not None
    portal["isNew"] = is_new
    return portal


def update_customer_profile(
    phone: str,
    name: str,
    address: str,
    landmark: str = "",
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    norm_phone = normalize_phone(phone)
    if len(norm_phone) < 10:
        return None
    conn = get_conn(db_path)
    try:
        conn.execute(
            "UPDATE customers SET name = ?, address = ?, landmark = ?, updated_at = ? WHERE phone = ?",
            (name.strip(), address.strip(), landmark.strip(), iso_now(), norm_phone),
        )
        conn.commit()
    finally:
        conn.close()
    return get_customer_portal(norm_phone, db_path=db_path)


def reset_customer_pin(phone: str, db_path: Path | None = None) -> bool:
    norm_phone = normalize_phone(phone)
    if len(norm_phone) < 10:
        return False
    conn = get_conn(db_path)
    try:
        cur = conn.execute("UPDATE customers SET pin_hash = '', updated_at = ? WHERE phone = ?", (iso_now(), norm_phone))
        conn.commit()
        return cur.rowcount > 0
    finally:
        conn.close()


def is_eligible_for_welcome18(conn: sqlite3.Connection, norm_phone: str) -> tuple[bool, str]:
    """Allow WELCOME18 strictly ONCE per mobile number and only on the first order."""
    if not norm_phone or len(norm_phone) < 10:
        return True, ""
    prior_coupon = conn.execute(
        """
        SELECT 1 FROM orders
        WHERE phone = ? AND (UPPER(coupon_code) = 'WELCOME18' OR UPPER(notes) LIKE ?)
        LIMIT 1
        """,
        (norm_phone, "%WELCOME18%"),
    ).fetchone()
    if prior_coupon:
        return False, "WELCOME18 coupon is mobile number par pehle use ho chuka hai. Normal 15% OFF par order karein."
    prior_order = conn.execute(
        """
        SELECT 1 FROM orders
        WHERE phone = ? AND order_type IN ('cart', 'prescription') AND order_status != 'cancelled'
        LIMIT 1
        """,
        (norm_phone,),
    ).fetchone()
    if prior_order:
        return False, "WELCOME18 sirf pehle order (first order) ke liye valid hai. Normal 15% OFF par order karein."
    return True, ""


def check_coupon_eligibility(phone: str, coupon_code: str, db_path: Path | None = None) -> dict[str, Any]:
    code = (coupon_code or "").strip().upper()
    if code != "WELCOME18":
        return {"valid": False, "message": "Valid code: WELCOME18 (15%→18% First Order Upgrade)"}
    norm_phone = normalize_phone(phone) or phone.strip()
    conn = get_conn(db_path)
    try:
        ok, msg = is_eligible_for_welcome18(conn, norm_phone)
        return {"valid": ok, "message": msg or "WELCOME18 valid! First order par 15%→18% OFF upgrade milega."}
    finally:
        conn.close()


def create_order_record(
    *,
    customer_name: str,
    phone: str,
    address: str,
    order_type: str,
    items: list[dict[str, Any]],
    payment_method: str = "UPI / Cash on Delivery",
    rx_filename: str = "",
    notes: str = "",
    ad_source: str = "direct",
    utm_campaign: str = "",
    course_days: int = 0,
    coupon_code: str = "",
    landmark: str = "",
    manual_total: float | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    conn = get_conn(db_path)
    try:
        clean_source = (ad_source or "direct").strip().lower()[:40]
        full_address = address.strip()
        if landmark.strip() and landmark.strip().lower() not in full_address.lower():
            full_address = f"{full_address} (Landmark: {landmark.strip()})"
        customer_id = upsert_customer(conn, customer_name, phone, address, clean_source, landmark=landmark)
        norm_phone = normalize_phone(phone) or phone.strip()

        # Recompute cart prices strictly from SQLite medicines table
        verified_items: list[dict[str, Any]] = []
        subtotal = 0.0
        if items and order_type == "cart":
            med_ids = [str(i.get("id", "")) for i in items if i.get("id")]
            med_map: dict[str, sqlite3.Row] = {}
            if med_ids:
                placeholders = ",".join("?" for _ in med_ids)
                for row in conn.execute(f"SELECT * FROM medicines WHERE id IN ({placeholders})", med_ids):
                    med_map[row["id"]] = row

            for raw in items:
                med_id = str(raw.get("id", ""))
                qty = max(0, int(raw.get("qty") or 0))
                if not med_id or qty <= 0:
                    continue
                med = med_map.get(med_id)
                if not med and med_id.startswith("ref:"):
                    med = build_ref_db.get_reference_medicine(med_id, sub_limit=0)
                if not med:
                    continue
                price_val = float(med["price"])
                mrp_val = float(med["mrp"])
                line_total = round(price_val * qty, 2)
                subtotal += line_total
                verified_items.append(
                    {
                        "id": med["id"],
                        "name": med["name"],
                        "brand": med["brand"] if "brand" in med.keys() else "",
                        "category": med["category"] if "category" in med.keys() else "",
                        "pack": med["pack"],
                        "mrp": mrp_val,
                        "price": price_val,
                        "qty": qty,
                        "rx": bool(med["rx"]),
                        "lineTotal": line_total,
                    }
                )
        elif items:
            verified_items = items

        delivery_cfg = app_config.STORE_META["delivery"]
        clean_coupon = (coupon_code or "").strip().upper()
        applied_coupon = ""
        promo_discount = 0.0
        final_notes = (notes or "").strip()
        if manual_total is not None:
            subtotal = round(float(manual_total), 2)
            delivery_fee = 0.0
            total = subtotal
        else:
            free_above = float(delivery_cfg["freeAbove"])
            fee = float(delivery_cfg["fee"])
            delivery_fee = 0.0 if (subtotal == 0 or subtotal >= free_above) else fee
            if order_type == "cart" and clean_coupon == "WELCOME18" and subtotal > 0:
                eligible, err_msg = is_eligible_for_welcome18(conn, norm_phone)
                if not eligible:
                    raise ValueError(err_msg)
                # NON-STACKING MRP SHIFT: upgrade <18% OFF items straight to 18% OFF MRP (round(MRP * 0.82)).
                # Items already discounted >=18% (e.g., Surgical 30% OFF) keep their better store price with Rs 0 extra.
                for vi in verified_items:
                    mrp_v = float(vi.get("mrp") or 0)
                    price_v = float(vi.get("price") or 0)
                    qty_v = int(vi.get("qty") or 0)
                    if mrp_v > 0 and qty_v > 0:
                        target_18 = float(round(mrp_v * 0.82))
                        if price_v > target_18:
                            promo_discount += (price_v - target_18) * qty_v
                promo_discount = round(promo_discount, 2)
                applied_coupon = "WELCOME18"
                tag = f"[Coupon: WELCOME18 MRP-Shift -Rs {int(promo_discount)}]"
                final_notes = f"{final_notes} {tag}".strip()
            total = round(max(0.0, subtotal - promo_discount) + delivery_fee, 2)

        due_date, refill_status = compute_refill_due_date(course_days)
        order_code = f"KMS-{secrets.token_hex(3).upper()}"
        now = iso_now()

        new_order_id = conn.insert_returning_id(
            """
            INSERT INTO orders (
                order_code, customer_id, customer_name, phone, address, order_type,
                items_json, subtotal, delivery_fee, total, payment_method, rx_filename,
                notes, ad_source, utm_campaign, course_days, refill_due_date,
                refill_status, order_status, coupon_code, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                order_code,
                customer_id,
                customer_name.strip(),
                norm_phone,
                full_address,
                order_type,
                json.dumps(verified_items),
                subtotal,
                delivery_fee,
                total,
                payment_method.strip() or "UPI / Cash on Delivery",
                rx_filename,
                final_notes,
                clean_source,
                (utm_campaign or "").strip()[:80],
                int(course_days),
                due_date,
                refill_status,
                "delivered" if order_type == "walkin" else "new",
                applied_coupon,
                now,
            ),
        )
        conn.commit()
        return {
            "id": new_order_id,
            "order_code": order_code,
            "customer_name": customer_name.strip(),
            "phone": norm_phone,
            "address": address.strip(),
            "order_type": order_type,
            "items": verified_items,
            "subtotal": subtotal,
            "coupon_code": applied_coupon,
            "coupon_discount": promo_discount,
            "delivery_fee": delivery_fee,
            "total": total,
            "rx_filename": rx_filename,
            "ad_source": clean_source,
            "course_days": int(course_days),
            "refill_due_date": due_date,
            "refill_status": refill_status,
            "created_at": now,
        }
    finally:
        conn.close()


def record_ad_visit(ad_source: str, utm_campaign: str = "", db_path: Path | None = None) -> None:
    conn = get_conn(db_path)
    try:
        conn.execute(
            "INSERT INTO ad_visits (ad_source, utm_campaign, created_at) VALUES (?, ?, ?)",
            ((ad_source or "direct").strip().lower()[:40], (utm_campaign or "").strip()[:80], iso_now()),
        )
        conn.commit()
    finally:
        conn.close()


def get_due_refills(within_days: int = 3, db_path: Path | None = None) -> list[dict[str, Any]]:
    """Return scheduled/reminded orders due today, overdue, or within `within_days`."""
    conn = get_conn(db_path)
    try:
        cutoff = (now_ist() + timedelta(days=within_days)).strftime("%Y-%m-%d")
        today = today_ist_str()
        rows = conn.execute(
            """
            SELECT * FROM orders
            WHERE refill_status IN ('scheduled', 'reminded')
              AND refill_due_date IS NOT NULL
              AND refill_due_date <= ?
              AND order_status != 'cancelled'
            ORDER BY refill_due_date ASC, id DESC
            """,
            (cutoff,),
        ).fetchall()

        results = []
        for r in rows:
            due = r["refill_due_date"]
            if due < today:
                urgency = "overdue"
            elif due == today:
                urgency = "due_today"
            else:
                urgency = "upcoming"
            results.append(_row_to_order_dict(r, urgency=urgency))
        return results
    finally:
        conn.close()


def mark_refills_notified_today(order_ids: list[int], db_path: Path | None = None) -> None:
    if not order_ids:
        return
    conn = get_conn(db_path)
    try:
        today = today_ist_str()
        placeholders = ",".join("?" for _ in order_ids)
        conn.execute(
            f"UPDATE orders SET last_reminded_date = ? WHERE id IN ({placeholders})",
            [today, *order_ids],
        )
        conn.commit()
    finally:
        conn.close()


def get_dashboard_data(db_path: Path | None = None) -> dict[str, Any]:
    conn = get_conn(db_path)
    try:
        today = today_ist_str()
        today_orders = conn.execute(
            "SELECT COUNT(*) AS cnt FROM orders WHERE substr(created_at, 1, 10) = ?", (today,)
        ).fetchone()["cnt"]
        new_orders = conn.execute(
            "SELECT COUNT(*) AS cnt FROM orders WHERE order_status = 'new'"
        ).fetchone()["cnt"]
        total_customers = conn.execute("SELECT COUNT(*) AS cnt FROM customers").fetchone()["cnt"]

        orders_rows = conn.execute(
            "SELECT * FROM orders ORDER BY id DESC LIMIT 100"
        ).fetchall()
        customers_rows = conn.execute(
            """
            SELECT c.*,
                   COUNT(o.id) AS order_count,
                   MAX(o.created_at) AS last_order_at
            FROM customers c
            LEFT JOIN orders o ON o.customer_id = c.id
            GROUP BY c.id
            ORDER BY c.id DESC
            LIMIT 200
            """
        ).fetchall()

        ad_orders = {
            r["ad_source"]: r["cnt"]
            for r in conn.execute("SELECT ad_source, COUNT(*) AS cnt FROM orders GROUP BY ad_source").fetchall()
        }
        ad_visits = {
            r["ad_source"]: r["cnt"]
            for r in conn.execute("SELECT ad_source, COUNT(*) AS cnt FROM ad_visits GROUP BY ad_source").fetchall()
        }

        refills = get_due_refills(within_days=3, db_path=db_path)
        due_now_count = sum(1 for r in refills if r["urgency"] in ("overdue", "due_today"))

        return {
            "stats": {
                "todayOrders": int(today_orders),
                "newOrders": int(new_orders),
                "dueRefillsNow": int(due_now_count),
                "totalCustomers": int(total_customers),
                "adOrders": ad_orders,
                "adVisits": ad_visits,
            },
            "orders": [_row_to_order_dict(r) for r in orders_rows],
            "refills": refills,
            "customers": [dict(r) for r in customers_rows],
            "medicines": list_medicines(only_in_stock=False, db_path=db_path),
            "todayIst": today,
        }
    finally:
        conn.close()


def update_order_fields(
    order_id: int,
    *,
    order_status: str | None = None,
    refill_status: str | None = None,
    course_days: int | None = None,
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    conn = get_conn(db_path)
    try:
        row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
        if not row:
            return None

        updates: list[str] = []
        params: list[Any] = []

        if order_status is not None:
            updates.append("order_status = ?")
            params.append(order_status)

        if course_days is not None:
            base_dt = datetime.strptime(row["created_at"], "%Y-%m-%d %H:%M:%S").replace(tzinfo=app_config.IST)
            due_date, auto_refill_status = compute_refill_due_date(course_days, start_dt=base_dt)
            updates.extend(["course_days = ?", "refill_due_date = ?", "refill_status = ?"])
            params.extend([course_days, due_date, auto_refill_status])
        elif refill_status is not None:
            updates.append("refill_status = ?")
            params.append(refill_status)

        if updates:
            params.append(order_id)
            conn.execute(f"UPDATE orders SET {', '.join(updates)} WHERE id = ?", params)
            conn.commit()

        updated = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
        return _row_to_order_dict(updated)
    finally:
        conn.close()


def upsert_medicine(
    *,
    med_id: str | None,
    name: str,
    composition: str,
    brand: str,
    category: str,
    pack: str,
    mrp: float,
    price: float,
    rx: bool,
    in_stock: bool,
    db_path: Path | None = None,
) -> dict[str, Any]:
    conn = get_conn(db_path)
    try:
        target_id = med_id or f"med-{re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')[:24]}-{secrets.token_hex(2)}"
        existing = conn.execute("SELECT id FROM medicines WHERE id = ?", (target_id,)).fetchone()
        if existing:
            conn.execute(
                """
                UPDATE medicines
                SET name = ?, composition = ?, brand = ?, category = ?, pack = ?,
                    mrp = ?, price = ?, rx = ?, in_stock = ?
                WHERE id = ?
                """,
                (name.strip(), composition.strip(), brand.strip(), category.strip(), pack.strip(),
                 float(mrp), float(price), int(rx), int(in_stock), target_id),
            )
        else:
            conn.execute(
                """
                INSERT INTO medicines (id, name, composition, brand, category, pack, mrp, price, rx, in_stock, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (target_id, name.strip(), composition.strip(), brand.strip(), category.strip(), pack.strip(),
                 float(mrp), float(price), int(rx), int(in_stock), iso_now()),
            )
        conn.commit()
        row = conn.execute("SELECT * FROM medicines WHERE id = ?", (target_id,)).fetchone()
        return {
            "id": row["id"],
            "name": row["name"],
            "composition": row["composition"],
            "brand": row["brand"],
            "category": row["category"],
            "pack": row["pack"],
            "mrp": float(row["mrp"]),
            "price": float(row["price"]),
            "rx": bool(row["rx"]),
            "inStock": bool(row["in_stock"]),
        }
    finally:
        conn.close()


_SEED_BY_ID = {
    m[0]: {
        "name": m[1],
        "composition": m[2],
        "brand": m[3],
        "category": m[4],
        "pack": m[5],
        "mrp": float(m[6]),
        "price": float(m[7]),
        "rx": bool(m[8]),
    }
    for m in app_config.SEED_MEDICINES
}


def _enrich_order_items(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    enriched = []
    for it in items:
        if not isinstance(it, dict):
            continue
        copy = dict(it)
        seed = _SEED_BY_ID.get(str(copy.get("id", "")))
        if seed:
            copy.setdefault("brand", seed["brand"])
            copy.setdefault("category", seed["category"])
            if not copy.get("pack"):
                copy["pack"] = seed["pack"]
            if not copy.get("mrp"):
                copy["mrp"] = seed["mrp"]
            if not copy.get("price"):
                copy["price"] = seed["price"]
            if not copy.get("brand"):
                copy["brand"] = seed["brand"]
        enriched.append(copy)
    return enriched


def _row_to_order_dict(r: sqlite3.Row, urgency: str = "") -> dict[str, Any]:
    try:
        items = _enrich_order_items(json.loads(r["items_json"] or "[]"))
    except ValueError:
        items = []
    return {
        "id": int(r["id"]),
        "orderCode": r["order_code"],
        "customerId": int(r["customer_id"]),
        "customerName": r["customer_name"],
        "phone": r["phone"],
        "address": r["address"],
        "orderType": r["order_type"],
        "items": items,
        "subtotal": float(r["subtotal"]),
        "deliveryFee": float(r["delivery_fee"]),
        "total": float(r["total"]),
        "paymentMethod": r["payment_method"],
        "rxFilename": r["rx_filename"],
        "notes": r["notes"],
        "adSource": r["ad_source"],
        "utmCampaign": r["utm_campaign"],
        "courseDays": int(r["course_days"]),
        "refillDueDate": r["refill_due_date"],
        "refillStatus": r["refill_status"],
        "orderStatus": r["order_status"],
        "lastRemindedDate": r["last_reminded_date"],
        "createdAt": r["created_at"],
        "urgency": urgency,
    }
