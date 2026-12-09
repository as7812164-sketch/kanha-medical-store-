# Kanha Medical Store — Full-Stack Storefront, Customer CRM & 28-Day Refill System

**Address:** Sports College Road, Near Dhruv Value Automobiles, Gorakhpur, Uttar Pradesh  
**Phone / WhatsApp:** +91 86877 64310

## Architecture
- **Customer Storefront (`/`)**: Mobile-first storefront with instant medicine search, 9 categories, 10-second Callback Lead Box, Prescription (`Parcha`) file upload, Cart with 10 KM Free Delivery, and UTM tracking (`?utm_source=instagram` / `google`).
- **Owner CRM (`/admin`)**: PIN-protected dashboard (default PIN `4310` — set `KANHA_ADMIN_PIN` in `.env`) with:
  - Live Orders & Protected Parcha Viewer
  - Shop Counter Walk-In Customer Entry
  - **28-Day Monthly Refill Queue** with 1-Tap `Call` & `WhatsApp Reminder`
  - Customers Directory & Ad Source Breakdown + Medicines Price/Stock Manager
- **Database**: Single-file SQLite database (`data/kanha_store.db`) + private prescription uploads (`data/uploads/`).

## Local Run (Windows / Mac / Linux)
```bash
pip install -r requirements.txt
uvicorn server:app --host 127.0.0.1 --port 8095
```
- Customer Store: `http://127.0.0.1:8095`
- Owner CRM: `http://127.0.0.1:8095/admin`

## 24x7 Cloud VPS Deployment (Ubuntu)
1. Copy folder to `/opt/kanha-medical-store` and create `.env` from `.env.example` (set strong `KANHA_ADMIN_PIN` & `KANHA_SESSION_SECRET`).
2. Create venv & install packages:
   ```bash
   python3 -m venv venv && ./venv/bin/pip install -r requirements.txt
   ```
3. Install systemd service from `deploy/kanha-medical.service` (`--workers 1` ensures SQLite + background scheduler stay single-instance).
4. Configure Nginx (`deploy/nginx-kanha.conf`) and run `certbot --nginx` for free HTTPS before running Instagram & Google Ads.

## Verification Tests
```bash
pytest tests/test_backend.py
node tests/verify.js
```
