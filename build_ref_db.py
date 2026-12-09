"""Build and query the 246k+ Indian Medicine Reference Index (SQLite FTS5)."""
from __future__ import annotations

import csv
import gzip
import io
import re
import sqlite3
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
GZ_PATH = BASE_DIR / "reference" / "indian_medicines.csv.gz"
REF_DB_PATH = BASE_DIR / "reference" / "ref_meds.db"


def build_reference_db(force: bool = False) -> Path | None:
    if not GZ_PATH.is_file():
        return None
    if REF_DB_PATH.is_file() and not force:
        return REF_DB_PATH

    tmp_path = REF_DB_PATH.with_suffix(".tmp")
    if tmp_path.exists():
        tmp_path.unlink()

    conn = sqlite3.connect(str(tmp_path))
    try:
        conn.executescript(
            """
            PRAGMA journal_mode=OFF;
            PRAGMA synchronous=OFF;
            PRAGMA temp_store=MEMORY;

            CREATE TABLE ref_meds (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                name_norm TEXT NOT NULL,
                mrp REAL NOT NULL,
                manufacturer TEXT NOT NULL,
                pack TEXT NOT NULL,
                comp1 TEXT NOT NULL,
                comp2 TEXT NOT NULL,
                salt_key TEXT NOT NULL
            );
            """
        )

        raw_csv = gzip.decompress(GZ_PATH.read_bytes()).decode("utf-8", "ignore")
        reader = csv.DictReader(io.StringIO(raw_csv))
        batch = []
        for r in reader:
            name = (r.get("name") or "").strip()
            if not name:
                continue
            try:
                mrp = round(float(r.get("price") or 0), 2)
            except ValueError:
                mrp = 0.0
            c1 = re.sub(r"\s+", " ", (r.get("comp1") or "").strip())
            c2 = re.sub(r"\s+", " ", (r.get("comp2") or "").strip())
            salt_key = f"{c1.lower()}|{c2.lower()}" if c1 else ""
            name_norm = re.sub(r"[^a-z0-9]+", " ", name.lower()).strip()
            batch.append(
                (
                    str(r.get("id") or ""),
                    name,
                    name_norm,
                    mrp,
                    (r.get("manufacturer") or "").strip(),
                    (r.get("pack") or "").strip(),
                    c1,
                    c2,
                    salt_key,
                )
            )
            if len(batch) >= 10000:
                conn.executemany("INSERT OR IGNORE INTO ref_meds VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", batch)
                batch.clear()
        if batch:
            conn.executemany("INSERT OR IGNORE INTO ref_meds VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", batch)

        conn.executescript(
            """
            CREATE INDEX idx_ref_name_norm ON ref_meds(name_norm);
            CREATE INDEX idx_ref_salt ON ref_meds(salt_key);

            CREATE VIRTUAL TABLE ref_meds_fts USING fts5(
                name_norm,
                comp1,
                comp2,
                manufacturer,
                content='ref_meds',
                content_rowid='rowid',
                tokenize='unicode61'
            );
            INSERT INTO ref_meds_fts(ref_meds_fts) VALUES('rebuild');
            """
        )
        conn.commit()
    finally:
        conn.close()

    if REF_DB_PATH.exists():
        REF_DB_PATH.unlink()
    tmp_path.rename(REF_DB_PATH)
    return REF_DB_PATH


def _format_ref_row(r: sqlite3.Row) -> dict[str, Any]:
    mrp = float(r["mrp"] or 0)
    # Indicative 12% store savings estimate on items >= Rs 25 (never exceeding MRP)
    if mrp >= 25:
        est_price = min(mrp, float(round(mrp * 0.88)))
    else:
        est_price = mrp
    comp_parts = [p for p in (r["comp1"], r["comp2"]) if p]
    pack_low = (r["pack"] or "").lower()
    if any(k in pack_low for k in ("syrup", "ml", "bottle", "drops", "suspension")):
        img = "images/prod-winter.jpg"
    elif any(k in pack_low for k in ("gel", "cream", "ointment", "spray", "tube")):
        img = "images/prod-wellness.jpg"
    elif any(k in pack_low for k in ("device", "strip", "meter", "thermometer")):
        img = "images/prod-devices.jpg"
    else:
        img = "images/prod-medicines.jpg"
    return {
        "id": f"ref:{r['id']}",
        "refId": r["id"],
        "name": r["name"],
        "composition": " + ".join(comp_parts),
        "brand": r["manufacturer"],
        "category": "Allopathy Medicine",
        "pack": r["pack"] or "Standard Pack",
        "mrp": mrp,
        "price": est_price,
        "rx": True,
        "inStock": True,
        "isReference": True,
        "image": img,
        "saltKey": r["salt_key"],
    }


def search_reference_medicines(query: str, limit: int = 12) -> list[dict[str, Any]]:
    if not REF_DB_PATH.is_file():
        return []
    tokens = [t for t in re.split(r"[^a-zA-Z0-9]+", (query or "").lower()) if t]
    if not tokens:
        return []

    norm_q = " ".join(tokens)
    fts_expr = " AND ".join(f"{t}*" for t in tokens[:6])
    prefix_like = f"{norm_q}%"
    word_like = f"% {norm_q}%"

    conn = sqlite3.connect(str(REF_DB_PATH))
    conn.row_factory = sqlite3.Row
    try:
        # Step 1: Prioritize exact prefix matches on normalized name (e.g. "telma" -> Telma 40 before Cartelma)
        rows = conn.execute(
            """
            SELECT * FROM ref_meds
            WHERE name_norm LIKE ? OR name_norm LIKE ?
            ORDER BY
                CASE WHEN name_norm LIKE ? THEN 0 ELSE 1 END,
                LENGTH(name) ASC,
                name ASC
            LIMIT ?
            """,
            (prefix_like, word_like, prefix_like, limit),
        ).fetchall()

        seen_ids = {r["id"] for r in rows}
        results = [_format_ref_row(r) for r in rows]

        # Step 2: Top up with FTS5 name_norm matches first, then broader composition matches
        if len(results) < limit:
            name_fts_expr = f"name_norm : ({fts_expr})"
            for expr in (name_fts_expr, fts_expr):
                if len(results) >= limit:
                    break
                fts_rows = conn.execute(
                    """
                    SELECT m.*
                    FROM ref_meds_fts f
                    JOIN ref_meds m ON m.rowid = f.rowid
                    WHERE ref_meds_fts MATCH ?
                    ORDER BY
                        CASE WHEN m.name_norm LIKE ? THEN 0 ELSE 1 END,
                        LENGTH(m.name) ASC
                    LIMIT ?
                    """,
                    (expr, f"{tokens[0]}%", limit * 2),
                ).fetchall()
                for r in fts_rows:
                    if r["id"] not in seen_ids:
                        seen_ids.add(r["id"])
                        results.append(_format_ref_row(r))
                        if len(results) >= limit:
                            break
        return results
    except sqlite3.Error:
        return []
    finally:
        conn.close()


def get_reference_medicine(ref_id: str, sub_limit: int = 6) -> dict[str, Any] | None:
    if not REF_DB_PATH.is_file():
        return None
    clean_id = str(ref_id or "").removeprefix("ref:")
    conn = sqlite3.connect(str(REF_DB_PATH))
    conn.row_factory = sqlite3.Row
    try:
        row = conn.execute("SELECT * FROM ref_meds WHERE id = ?", (clean_id,)).fetchone()
        if not row:
            return None
        detail = _format_ref_row(row)
        substitutes = []
        if row["salt_key"]:
            subs = conn.execute(
                """
                SELECT * FROM ref_meds
                WHERE salt_key = ? AND id != ?
                ORDER BY mrp ASC
                LIMIT ?
                """,
                (row["salt_key"], clean_id, sub_limit),
            ).fetchall()
            substitutes = [_format_ref_row(s) for s in subs]
        detail["substitutes"] = substitutes
        return detail
    finally:
        conn.close()


if __name__ == "__main__":
    import time

    t0 = time.time()
    out = build_reference_db(force=True)
    print("BUILT:", out, "SIZE_MB:", round(out.stat().st_size / (1024 * 1024), 2), "TIME:", round(time.time() - t0, 2))
