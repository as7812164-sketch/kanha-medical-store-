"""Central configuration for Kanha Medical Store FastAPI + SQLite app."""
from __future__ import annotations

import logging
import os
import secrets
from datetime import timedelta, timezone
from pathlib import Path

logger = logging.getLogger("kanha.config")

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = Path(os.getenv("KANHA_DATA_DIR", BASE_DIR / "data"))
DB_PATH = Path(os.getenv("KANHA_DB_PATH", DATA_DIR / "kanha_store.db"))
UPLOAD_DIR = Path(os.getenv("KANHA_UPLOAD_DIR", DATA_DIR / "uploads"))

IST = timezone(timedelta(hours=5, minutes=30))

# Security & Admin Auth
_ENV_ADMIN_PIN = os.getenv("KANHA_ADMIN_PIN", "").strip()
ADMIN_PIN = _ENV_ADMIN_PIN or "4310"
if not _ENV_ADMIN_PIN:
    logger.warning("KANHA_ADMIN_PIN env var not set; using local fallback PIN. Set a strong 6-8 digit PIN in production.")

_ENV_SESSION_SECRET = os.getenv("KANHA_SESSION_SECRET", "").strip()
SESSION_SECRET = _ENV_SESSION_SECRET or secrets.token_hex(32)
if not _ENV_SESSION_SECRET:
    logger.warning("KANHA_SESSION_SECRET env var not set; sessions will reset on server restart.")
ADMIN_COOKIE_NAME = "kanha_admin_session"
CUSTOMER_COOKIE_NAME = "kanha_customer_session"
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

# Optional Permanent PostgreSQL Database (Neon.tech / Supabase Free Tier)
_RAW_DB_URL = os.getenv("DATABASE_URL", "").strip()
if _RAW_DB_URL.startswith("postgres://"):
    _RAW_DB_URL = "postgresql://" + _RAW_DB_URL[len("postgres://"):]
DATABASE_URL = _RAW_DB_URL

# Optional Telegram Alerts for Owner (Instant Order + Parcha Photo Backup + Day-28 Morning Digest)
TELEGRAM_BOT_TOKEN = os.getenv("KANHA_TELEGRAM_BOT_TOKEN", "").strip()
TELEGRAM_CHAT_ID = os.getenv("KANHA_TELEGRAM_CHAT_ID", "").strip()

# Optional Ad Tracking Pixels
META_PIXEL_ID = os.getenv("KANHA_META_PIXEL_ID", "").strip()
GA_MEASUREMENT_ID = os.getenv("KANHA_GA_MEASUREMENT_ID", "").strip()

STORE_META = {
    "storeName": "Kanha Medical Store",
    "tagline": "100% Genuine Medicines & Free Home Delivery",
    "whatsappNumber": os.getenv("KANHA_WHATSAPP_NUMBER", "918687764310"),
    "phoneDisplay": os.getenv("KANHA_PHONE_DISPLAY", "+91 86877 64310"),
    "email": os.getenv("KANHA_EMAIL", "care@kanhamedical.in"),
    "drugLicenseNo": os.getenv("KANHA_DRUG_LICENSE", "UP Drug License Verified (Form 20 / 21)"),
    "pharmacistName": os.getenv("KANHA_PHARMACIST_NAME", "Akash Yadav (Owner & Pharmacist)"),
    "address": "Sports College Road, Jungle Nakaha No. 2, Bhagwanpur (Near True Value Automobiles), Gorakhpur - 273004, UP",
    "landmark": "Near True Value Automobiles, Sports College Road, Bhagwanpur, Gorakhpur",
    "timings": {
        "days": "Open All 7 Days • 24×7 Emergency Support",
        "hoursDisplay": "8:00 AM – 10:30 PM (24 Hr On Call)",
        "openHour24": 8.0,
        "closeHour24": 22.5,
        "emergencyNote": "Urgent night orders ke liye WhatsApp ya call karein",
    },
    "delivery": {
        "estimatedTime": "30–45 mins free delivery",
        "radiusKm": 10,
        "freeAbove": 0,
        "fee": 0,
    },
    "maps": {
        "directionsUrl": "https://maps.google.com/?q=Kanha+Medical+Store+Sports+College+Road+Near+True+Value+Automobiles+Gorakhpur",
        "embedQuery": "Sports College Road, Near True Value Automobiles, Gorakhpur, Uttar Pradesh",
    },
    "promoBanner": {
        "badge": "GRAND WELCOME • CODE: WELCOME18",
        "title": "Flat 18% OFF + Free Delivery",
        "subtitle": "First order 18% OFF • Regular Meds Flat 15% OFF • Gorakhpur",
        "ctaText": "Claim 18% OFF",
        "targetCategory": "All",
        "coupon": "WELCOME18",
        "image": "images/hero-slide-welcome18.png",
    },
    "promoSlides": [
        {
            "id": "slide-1",
            "badge": "GRAND WELCOME • CODE: WELCOME18",
            "title": "Flat 18% OFF + Free Delivery",
            "subtitle": "First order 18% OFF • Regular Meds Flat 15% OFF • Gorakhpur",
            "ctaText": "Claim 18% OFF",
            "targetCategory": "All",
            "coupon": "WELCOME18",
            "image": "images/hero-slide-welcome18.png",
        },
        {
            "id": "slide-2",
            "badge": "WINTER & BABY SPECIAL",
            "title": "Winter Immunity & Baby Care",
            "subtitle": "Chyawanprash, Vicks, Zandu Balm & MamyPoko Pants",
            "ctaText": "Shop Winter",
            "targetCategory": "Winter Essentials",
            "image": "images/hero-slide-winter.png",
        },
        {
            "id": "slide-3",
            "badge": "BP & SUGAR • FLAT 15% OFF",
            "title": "Daily Meds & 28-Day Refill",
            "subtitle": "Telma, Glycomet, Omron BP & Accu-Chek Sugar Machine",
            "ctaText": "Shop Now",
            "targetCategory": "Senior Care",
            "image": "images/hero-slide-bpsugar.png",
        },
        {
            "id": "slide-4",
            "badge": "HOSPITAL GRADE • FLAT 30% OFF",
            "title": "Surgical Items Flat 30% OFF",
            "subtitle": "3M Micropore, Romsons IV Cannula, Masks & Dressing Kits",
            "ctaText": "Shop 30% OFF",
            "targetCategory": "Surgical",
            "image": "images/hero-slide-surgical.png",
        },
    ],
    "refillReminderDays": int(os.getenv("KANHA_REFILL_REMINDER_DAYS", "28")),
}

CATEGORY_IMAGES = {
    "Medicines": "images/cat-medicines.jpg",
    "Baby Care": "images/cat-baby.jpg",
    "Personal Care": "images/cat-personal.jpg",
    "Winter Essentials": "images/cat-winter.jpg",
    "Wellness": "images/cat-wellness.jpg",
    "Ayurveda": "images/cat-ayurveda.jpg",
    "Senior Care": "images/cat-senior.jpg",
    "Nutrition": "images/cat-nutrition.jpg",
    "Devices": "images/cat-devices.jpg",
    "Surgical": "images/cat-surgical.jpg",
}

MEDICINE_IMAGES = {
    "dev-bp-monitor": "images/prod-bp-machine.jpg",
    "dev-oximeter": "images/prod-bp-machine.jpg",
}

CATEGORIES = [
    {"id": "Medicines", "label": "Medicines", "bg": "#CCFBF1", "color": "#0F766E", "image": "images/cat-medicines.jpg"},
    {"id": "Baby Care", "label": "Baby Care", "bg": "#DBEAFE", "color": "#2563EB", "image": "images/cat-baby.jpg"},
    {"id": "Personal Care", "label": "Personal Care", "bg": "#FCE7F3", "color": "#DB2777", "image": "images/cat-personal.jpg"},
    {"id": "Winter Essentials", "label": "Winter Care", "bg": "#FFEDD5", "color": "#EA580C", "image": "images/cat-winter.jpg"},
    {"id": "Wellness", "label": "Wellness", "bg": "#DCFCE7", "color": "#16A34A", "image": "images/cat-wellness.jpg"},
    {"id": "Ayurveda", "label": "Himalaya & Herb", "bg": "#FEE2E2", "color": "#DC2626", "image": "images/cat-ayurveda.jpg"},
    {"id": "Senior Care", "label": "BP & Sugar", "bg": "#EDE9FE", "color": "#7C3AED", "image": "images/cat-senior.jpg"},
    {"id": "Nutrition", "label": "Nutrition", "bg": "#FEF9C3", "color": "#CA8A04", "image": "images/cat-nutrition.jpg"},
    {"id": "Devices", "label": "BP & Devices", "bg": "#E2E8F0", "color": "#334155", "image": "images/cat-devices.jpg"},
    {"id": "Surgical", "label": "Surgical 30%", "bg": "#FEE2E2", "color": "#DC2626", "image": "images/cat-surgical.jpg"},
]

OFFERS = [
    {
        "id": "off-welcome",
        "badge": "FLAT 18% OFF • CODE: WELCOME18",
        "title": "Flat 18% OFF on First Order + Free Delivery",
        "desc": "Sports College Road & Gorakhpur me 30–45 min fast free delivery.",
        "filterCategory": "All",
    },
    {
        "id": "off-winter-baby",
        "badge": "WINTER & BABY SPECIAL • UP TO 20% OFF",
        "title": "Johnson's Baby, Pampers, MamyPoko & Chyawanprash",
        "desc": "Sardiyon me bachon aur parivaar ke winter essentials par bumper savings.",
        "filterCategory": "Baby Care",
    },
    {
        "id": "off-devices",
        "badge": "UP TO 20% OFF • HOME HEALTH",
        "title": "BP Machine, Sugar Glucometer & Monthly Refills",
        "desc": "Omron BP Monitor, Accu-Chek, aur 28-Day regular BP/Sugar refill reminder.",
        "filterCategory": "Devices",
    },
]

# 48 curated fast-selling medicines, Baby Care, Himalaya/Ayurveda, Surgical (30% OFF), Vet & Devices
SEED_MEDICINES = [
    # Medicines (Flat 15% OFF)
    ("med-dolo-650", "Dolo 650 Tablet", "Paracetamol IP 650 mg (Fever & Pain)", "Micro Labs", "Medicines", "Strip of 15 Tablets", 40, 34, 0),
    ("med-pan-d", "Pan-D Capsule PR", "Pantoprazole 40 mg + Domperidone 30 mg", "Alkem Labs", "Medicines", "Strip of 15 Capsules", 220, 187, 0),
    ("med-pantosec-d", "Pantosec-D SR Capsule", "Pantoprazole 40 mg + Domperidone 30 mg (Acidity)", "Cipla", "Medicines", "Strip of 10 Capsules", 148, 126, 0),
    ("med-azithral-500", "Azithral 500 Tablet", "Azithromycin IP 500 mg", "Alembic Pharma", "Medicines", "Strip of 5 Tablets", 132, 112, 1),
    ("med-augmentin-625", "Augmentin 625 Duo", "Amoxycillin 500 mg + Clavulanic Acid 125 mg", "GSK Pharma", "Medicines", "Strip of 10 Tablets", 223, 190, 1),
    ("med-combiflam", "Combiflam Tablet", "Ibuprofen 400 mg + Paracetamol 325 mg", "Sanofi", "Medicines", "Strip of 20 Tablets", 48, 41, 0),

    # Baby Care (Pampers, MamyPoko, Johnson's, Himalaya)
    ("baby-pampers-m", "Pampers Active Baby Pants (M)", "Ultra-Absorb Baby Diaper Pants", "Pampers", "Baby Care", "Pack of 38 Pants", 599, 499, 0),
    ("baby-mamypoko-l", "MamyPoko Pants Extra Absorb (L)", "All-Night Leak Lock Baby Pants", "MamyPoko", "Baby Care", "Pack of 34 Pants", 549, 459, 0),
    ("baby-lotion", "Johnson's Baby Lotion", "Mild Hypoallergenic Daily Moisturizer", "Johnson & Johnson", "Baby Care", "Bottle of 200 ml", 225, 189, 0),
    ("baby-powder", "Johnson's Baby Powder", "Soft Clinically Mild Baby Powder", "Johnson & Johnson", "Baby Care", "Bottle of 200 g", 185, 159, 0),
    ("baby-himalaya-cream", "Himalaya Baby Cream", "Olive Oil & Country Mallow Gentle Skin Care", "Himalaya Wellness", "Baby Care", "Tube of 100 ml", 170, 142, 0),

    # Personal Care
    ("pers-dettol-550", "Dettol Antiseptic Liquid", "Chloroxylenol IP 4.8% w/v First Aid", "Reckitt", "Personal Care", "Bottle of 550 ml", 249, 212, 0),
    ("pers-cetaphil", "Cetaphil Gentle Cleanser", "Niacinamide + Panthenol Soap-Free Wash", "Galderma", "Personal Care", "Bottle of 125 ml", 399, 345, 0),
    ("pers-himalaya-neem", "Himalaya Neem Face Wash", "Purifying Neem & Turmeric Pimple Care", "Himalaya Wellness", "Personal Care", "Tube of 150 ml", 210, 175, 0),
    ("pers-boroline", "Boroline Antiseptic Cream", "Boric Acid + Zinc Oxide Winter Skin Repair", "GD Pharma", "Personal Care", "Tube of 40 g", 90, 79, 0),

    # Winter Essentials (Flat 15% OFF on Ayurvedic & Allopathic Meds)
    ("win-chyawanprash", "Dabur Chyawanprash", "Awaleha • 40+ Ayurvedic Immunity Herbs", "Dabur", "Winter Essentials", "Jar of 950 g", 420, 357, 0),
    ("win-dabur-honey", "Dabur Pure Honey", "100% Pure Sunderban Honey • Winter Immunity", "Dabur", "Winter Essentials", "Bottle of 500 g", 280, 238, 0),
    ("win-vicks-vaporub", "Vicks VapoRub Balm", "Menthol + Camphor + Eucalyptus Cold Relief", "P&G Health", "Winter Essentials", "Bottle of 50 ml", 175, 149, 0),
    ("win-zandu-balm", "Zandu Balm Ultra Power", "Strong Headache, Cold & Body Ache Balm", "Emami", "Winter Essentials", "Bottle of 25 ml", 115, 98, 0),
    ("win-benadryl", "Benadryl Cough Formula", "Diphenhydramine + Ammonium Chloride", "Kenvue / J&J", "Winter Essentials", "Bottle of 150 ml", 160, 136, 0),
    ("win-montair-lc", "Montair LC Tablet", "Montelukast 10 mg + Levocetirizine 5 mg", "Cipla", "Winter Essentials", "Strip of 15 Tablets", 350, 298, 1),
    ("win-vaseline-400", "Vaseline Intensive Winter Lotion", "Deep Restore Micro-Droplets Moisturizer", "HUL", "Winter Essentials", "Bottle of 400 ml", 399, 325, 0),

    # Wellness & OTC
    ("well-volini-gel", "Volini Pain Relief Gel", "Diclofenac Diethylamine + Methyl Salicylate", "Sun Pharma", "Wellness", "Tube of 75 g", 245, 208, 0),
    ("well-moov-spray", "Moov Pain Relief Spray", "Fast Action Back, Knee & Muscle Spray", "Reckitt", "Wellness", "Can of 80 g", 295, 249, 0),
    ("well-electral-ors", "Electral ORS Powder", "WHO Oral Rehydration Salts", "FDC Limited", "Wellness", "Pack of 21.8 g", 25, 22, 0),
    ("well-digene-gel", "Digene Acidity Gel Mint", "Fast Gas & Acidity Relief Syrup", "Abbott", "Wellness", "Bottle of 200 ml", 175, 149, 0),
    ("well-pudinhara", "Dabur Pudin Hara Pearls", "Natural Mint Stomach & Gas Relief", "Dabur", "Wellness", "Pack of 10 Pearls", 32, 28, 0),

    # Ayurveda (Flat 15% OFF)
    ("ayur-ashwagandha", "Himalaya Ashwagandha", "Pure Ashwagandha Root Immunity & Stress Care", "Himalaya Wellness", "Ayurveda", "Bottle of 60 Tablets", 240, 204, 0),
    ("ayur-liv52", "Himalaya Liv.52 DS", "Double Strength Herbal Liver Care Formula", "Himalaya Wellness", "Ayurveda", "Bottle of 60 Tablets", 210, 178, 0),
    ("ayur-honitus", "Dabur Honitus Cough Syrup", "Honey + Tulsi + Mulethi Herbal Cough Relief", "Dabur", "Ayurveda", "Bottle of 100 ml", 120, 102, 0),
    ("ayur-giloy", "Baidyanath Giloy Juice", "Natural Immunity & Fever Recovery Juice", "Baidyanath", "Ayurveda", "Bottle of 500 ml", 220, 187, 0),
    ("vet-calcium-1l", "Pashu Calcium & Mineral Tonic (Vet)", "Veterinary Milk & Bone Strength Supplement", "VetCare India", "Ayurveda", "Bottle of 1 Litre", 280, 238, 0),

    # Senior Care (BP & Sugar Regulars — Flat 15% OFF)
    ("sen-shelcal-500", "Shelcal 500 Tablet", "Calcium 500 mg + Vitamin D3 250 IU", "Torrent Pharma", "Senior Care", "Strip of 15 Tablets", 158, 134, 0),
    ("sen-telma-40", "Telma 40 Tablet", "Telmisartan IP 40 mg (BP Care)", "Glenmark", "Senior Care", "Strip of 15 Tablets", 214, 182, 1),
    ("sen-telma-h", "Telma H Tablet", "Telmisartan 40 mg + Hydrochlorothiazide 12.5 mg", "Glenmark", "Senior Care", "Strip of 15 Tablets", 290, 246, 1),
    ("sen-glycomet-500", "Glycomet 500 SR", "Metformin Hydrochloride SR 500 mg", "USV Pvt Ltd", "Senior Care", "Strip of 20 Tablets", 54, 46, 1),
    ("sen-glycomet-gp1", "Glycomet-GP 1 Tablet", "Glimepiride 1 mg + Metformin 500 mg SR", "USV Pvt Ltd", "Senior Care", "Strip of 15 Tablets", 117, 99, 1),

    # Nutrition
    ("nut-becosules-z", "Becosules Z Capsule", "Vitamin B-Complex + Vitamin C + Zinc", "Pfizer", "Nutrition", "Strip of 20 Capsules", 56, 48, 0),
    ("nut-zincovit", "Zincovit Tablet", "Multivitamin + Multimineral + Grape Seed", "Apex Labs", "Nutrition", "Strip of 15 Tablets", 110, 94, 0),
    ("nut-ensure", "Ensure Vanilla Nutrition", "Complete Balanced Protein & 32 Nutrients", "Abbott", "Nutrition", "Jar of 400 g", 765, 659, 0),

    # Devices (BP Machine, Sugar Machine, Strips, Thermometer, Oximeter)
    ("dev-bp-monitor", "Omron HEM-7120 BP Monitor", "Fully Automatic Digital Arm BP Machine", "Omron Healthcare", "Devices", "1 Unit + Cuff + Warranty", 2490, 1990, 0),
    ("dev-glucometer", "Accu-Chek Active Sugar Machine", "Blood Glucose Meter Kit + 10 Free Strips", "Roche Diabetes", "Devices", "1 Glucometer Kit", 1299, 1075, 0),
    ("dev-accu-chek", "Accu-Chek Active 50 Strips", "Blood Glucose Test Strips", "Roche Diabetes", "Devices", "Box of 50 Strips", 1099, 925, 0),
    ("dev-thermometer", "Dr. Morepen Thermometer", "Digital Clinical Fever Thermometer", "Morepen Labs", "Devices", "1 Unit (With Case)", 195, 159, 0),
    ("dev-oximeter", "Dr. Trust Pulse Oximeter", "Fingertip SpO2 & Pulse Rate Monitor", "Dr. Trust", "Devices", "1 Unit + Batteries", 1499, 1199, 0),

    # Surgical Items (30% OFF)
    ("surg-dressing-kit", "Sterile Surgical Dressing & Bandage Kit", "Gauze + Micropore Tape + Antiseptic Pad (30% OFF)", "Romsons / 3M", "Surgical", "Complete Dressing Pack", 200, 140, 0),
    ("surg-iv-cannula", "Romsons IV Cannula & Infusion Set", "Sterile Disposable Surgical Set (30% OFF)", "Romsons", "Surgical", "Pack of 2 Sets", 180, 126, 0),
    ("surg-n95-mask", "3-Ply Surgical & N95 Mask Pack", "Hospital Grade Melt-Blown Protection (30% OFF)", "3M / Kare", "Surgical", "Box of 20 Masks", 250, 175, 0),
]

BEST_SELLER_IDS = [
    "ayur-ashwagandha",
    "pers-dettol-550",
    "win-zandu-balm",
    "baby-pampers-m",
    "baby-mamypoko-l",
    "baby-lotion",
    "dev-bp-monitor",
    "dev-glucometer",
    "win-chyawanprash",
    "ayur-liv52",
    "well-volini-gel",
    "med-pantosec-d",
]
