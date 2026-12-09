"""Central configuration for Kanha Medical Store FastAPI + SQLite app."""
from __future__ import annotations

import os
import secrets
from datetime import timedelta, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = Path(os.getenv("KANHA_DATA_DIR", BASE_DIR / "data"))
DB_PATH = Path(os.getenv("KANHA_DB_PATH", DATA_DIR / "kanha_store.db"))
UPLOAD_DIR = Path(os.getenv("KANHA_UPLOAD_DIR", DATA_DIR / "uploads"))

IST = timezone(timedelta(hours=5, minutes=30))

# Security & Admin Auth
ADMIN_PIN = os.getenv("KANHA_ADMIN_PIN", "4310")
SESSION_SECRET = os.getenv("KANHA_SESSION_SECRET", "") or secrets.token_hex(32)
ADMIN_COOKIE_NAME = "kanha_admin_session"
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

# Optional Telegram Alerts for Owner (Instant Order + Day-28 Morning Digest)
TELEGRAM_BOT_TOKEN = os.getenv("KANHA_TELEGRAM_BOT_TOKEN", "").strip()
TELEGRAM_CHAT_ID = os.getenv("KANHA_TELEGRAM_CHAT_ID", "").strip()

# Optional Ad Tracking Pixels
META_PIXEL_ID = os.getenv("KANHA_META_PIXEL_ID", "").strip()
GA_MEASUREMENT_ID = os.getenv("KANHA_GA_MEASUREMENT_ID", "").strip()

# Store Profile Defaults
STORE_META = {
    "storeName": "Kanha Medical Store",
    "tagline": "100% Genuine Medicines & Free Home Delivery (10 KM)",
    "whatsappNumber": os.getenv("KANHA_WHATSAPP_NUMBER", "918687764310"),
    "phoneDisplay": os.getenv("KANHA_PHONE_DISPLAY", "+91 86877 64310"),
    "email": os.getenv("KANHA_EMAIL", "care@kanhamedical.example"),
    "drugLicenseNo": os.getenv("KANHA_DRUG_LICENSE", "DL-DEMO-20B/21B-00412"),
    "pharmacistName": os.getenv("KANHA_PHARMACIST_NAME", "Registered Pharmacist"),
    "address": "Sports College Road, Near Dhruv Value Automobiles, Gorakhpur, Uttar Pradesh",
    "landmark": "Near Dhruv Value Automobiles, Sports College Road, Gorakhpur",
    "timings": {
        "days": "Monday – Sunday (All 7 Days Open)",
        "hoursDisplay": "8:00 AM – 10:30 PM",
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
        "directionsUrl": "https://maps.google.com/?q=Kanha+Medical+Store+Sports+College+Road+Near+Dhruv+Value+Automobiles+Gorakhpur",
        "embedQuery": "Sports College Road, Near Dhruv Value Automobiles, Gorakhpur, Uttar Pradesh",
    },
    "promoBanner": {
        "title": "Winter Wellness Collection",
        "subtitle": "Up to 16% OFF • Free Delivery 10 KM",
        "ctaText": "Shop Now",
        "targetCategory": "Winter Essentials",
        "image": "images/banner-winter.jpg",
    },
    "refillReminderDays": int(os.getenv("KANHA_REFILL_REMINDER_DAYS", "28")),
}

CATEGORY_IMAGES = {
    "Medicines": "images/prod-medicines.jpg",
    "Baby Care": "images/prod-baby.jpg",
    "Personal Care": "images/prod-personal.jpg",
    "Winter Essentials": "images/prod-winter.jpg",
    "Wellness": "images/prod-wellness.jpg",
    "Ayurveda": "images/prod-ayurveda.jpg",
    "Senior Care": "images/prod-senior.jpg",
    "Nutrition": "images/prod-nutrition.jpg",
    "Devices": "images/prod-devices.jpg",
}

CATEGORIES = [
    {"id": "Medicines", "label": "Medicines", "bg": "#CCFBF1", "color": "#0F766E"},
    {"id": "Baby Care", "label": "Baby Care", "bg": "#DBEAFE", "color": "#2563EB"},
    {"id": "Personal Care", "label": "Personal Care", "bg": "#FCE7F3", "color": "#DB2777"},
    {"id": "Winter Essentials", "label": "Winter Essentials", "bg": "#FFEDD5", "color": "#EA580C"},
    {"id": "Wellness", "label": "Wellness", "bg": "#DCFCE7", "color": "#16A34A"},
    {"id": "Ayurveda", "label": "Ayurveda", "bg": "#FEE2E2", "color": "#DC2626"},
    {"id": "Senior Care", "label": "Senior Care", "bg": "#EDE9FE", "color": "#7C3AED"},
    {"id": "Nutrition", "label": "Nutrition", "bg": "#FEF9C3", "color": "#CA8A04"},
    {"id": "Devices", "label": "Devices", "bg": "#F1F5F9", "color": "#475569"},
]

OFFERS = [
    {
        "id": "off-delivery",
        "badge": "10 KM FREE DELIVERY",
        "title": "Free Home Delivery up to 10 KM in Gorakhpur",
        "desc": "Sports College Road & nearby areas me tez aur safe home delivery.",
        "filterCategory": "All",
    },
    {
        "id": "off-winter",
        "badge": "WINTER SPECIAL",
        "title": "Up to 15% OFF on Winter & Immunity Care",
        "desc": "Chyawanprash, Cough Syrups, Moisturizers aur Pain Relief gels par special discount.",
        "filterCategory": "Winter Essentials",
    },
    {
        "id": "off-chronic",
        "badge": "28-DAY REFILL",
        "title": "Monthly BP & Sugar Refill + Free Reminder",
        "desc": "Har mahine regular medicines par savings + 28ve din automatic refill follow-up.",
        "filterCategory": "Senior Care",
    },
]

SEED_MEDICINES = [
    ("med-dolo-650", "Dolo 650 Tablet", "Paracetamol IP 650 mg", "Micro Labs", "Medicines", "Strip of 15 Tablets", 36, 30, 0),
    ("med-pan-d", "Pan-D Capsule PR", "Pantoprazole 40 mg + Domperidone 30 mg", "Alkem Labs", "Medicines", "Strip of 15 Capsules", 215, 182, 0),
    ("med-azithral-500", "Azithral 500 Tablet", "Azithromycin IP 500 mg", "Alembic Pharma", "Medicines", "Strip of 5 Tablets", 132, 114, 1),
    ("med-augmentin-625", "Augmentin 625 Duo", "Amoxycillin 500 mg + Clavulanic Acid 125 mg", "GSK Pharma", "Medicines", "Strip of 10 Tablets", 223, 192, 1),
    ("win-chyawanprash", "Dabur Chyawanprash", "Awaleha • 40+ Ayurvedic Immunity Herbs", "Dabur", "Winter Essentials", "Jar of 950 g", 425, 357, 0),
    ("win-benadryl", "Benadryl Cough Formula", "Diphenhydramine + Ammonium Chloride", "Kenvue / J&J", "Winter Essentials", "Bottle of 150 ml", 158, 136, 0),
    ("win-vicks-vaporub", "Vicks VapoRub Balm", "Menthol + Camphor + Eucalyptus Oil", "P&G Health", "Winter Essentials", "Bottle of 50 ml", 175, 149, 0),
    ("win-montair-lc", "Montair LC Tablet", "Montelukast 10 mg + Levocetirizine 5 mg", "Cipla", "Winter Essentials", "Strip of 15 Tablets", 350, 298, 1),
    ("baby-pampers-m", "Pampers Active Baby Pants", "Ultra-Absorb Diaper Pants (Medium)", "Pampers", "Baby Care", "Pack of 38 Pants", 599, 499, 0),
    ("baby-lotion", "Johnson's Baby Lotion", "Mild Hypoallergenic Daily Moisturizer", "Johnson & Johnson", "Baby Care", "Bottle of 200 ml", 225, 192, 0),
    ("pers-dettol-550", "Dettol Antiseptic Liquid", "Chloroxylenol IP 4.8% w/v", "Reckitt", "Personal Care", "Bottle of 550 ml", 249, 215, 0),
    ("pers-cetaphil", "Cetaphil Gentle Cleanser", "Niacinamide + Panthenol Soap-Free Wash", "Galderma", "Personal Care", "Bottle of 125 ml", 399, 345, 0),
    ("well-volini-gel", "Volini Pain Relief Gel", "Diclofenac Diethylamine + Methyl Salicylate", "Sun Pharma", "Wellness", "Tube of 75 g", 245, 209, 0),
    ("well-electral-ors", "Electral ORS Powder", "WHO Oral Rehydration Salts", "FDC Limited", "Wellness", "Pack of 21.8 g", 25, 22, 0),
    ("ayur-liv52", "Himalaya Liv.52 DS", "Herbal Liver Care Formula", "Himalaya Wellness", "Ayurveda", "Bottle of 60 Tablets", 210, 179, 0),
    ("ayur-honitus", "Dabur Honitus Syrup", "Honey + Tulsi + Mulethi Herbal Cough Relief", "Dabur", "Ayurveda", "Bottle of 100 ml", 120, 104, 0),
    ("sen-shelcal-500", "Shelcal 500 Tablet", "Calcium 500 mg + Vitamin D3 250 IU", "Torrent Pharma", "Senior Care", "Strip of 15 Tablets", 158, 134, 0),
    ("sen-telma-40", "Telma 40 Tablet", "Telmisartan IP 40 mg (BP Care)", "Glenmark", "Senior Care", "Strip of 15 Tablets", 214, 182, 1),
    ("sen-glycomet-500", "Glycomet 500 SR", "Metformin Hydrochloride SR 500 mg", "USV Pvt Ltd", "Senior Care", "Strip of 20 Tablets", 54, 46, 1),
    ("nut-becosules-z", "Becosules Z Capsule", "Vitamin B-Complex + Vitamin C + Zinc", "Pfizer", "Nutrition", "Strip of 20 Capsules", 56, 48, 0),
    ("nut-ensure", "Ensure Vanilla Nutrition", "Complete Balanced Protein & 32 Nutrients", "Abbott", "Nutrition", "Jar of 400 g", 765, 659, 0),
    ("dev-accu-chek", "Accu-Chek Active Strips", "Blood Glucose Test Strips", "Roche Diabetes", "Devices", "Box of 50 Strips", 1099, 925, 0),
    ("dev-thermometer", "Dr. Morepen Thermometer", "Digital Clinical Fever Thermometer", "Morepen Labs", "Devices", "1 Unit (With Case)", 195, 159, 0),
]
