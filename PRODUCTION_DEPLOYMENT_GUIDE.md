# Khushi Kirana — Production Deployment Guide

This guide covers taking Khushi Kirana from local LAN development (`dev:lan` / `192.168.31.242`) to a public HTTPS production environment when the shopkeeper is ready to go live.

> **Important:** Do NOT run `PAYMENT_MODE=live` or deploy publicly until secrets are rotated, external accounts are verified by Anil Singh, and `REAL_INVENTORY_SETUP_GUIDE_HI.md` is completed.

---

## 1. Recommended Production Architecture

| Component | Recommended Affordable Host | Notes |
| :--- | :--- | :--- |
| **Customer Website** (`frontend/`) | **Vercel** or **Netlify** (Static CDN) | Zero-cost SSL, global CDN, SPA rewrites to `index.html`. |
| **Private Shopkeeper Portal** (`admin-web/`) | **Vercel** or **Netlify** (Separate Private Project/Domain) | Never host under customer URLs; e.g., `admin.khushikirana...` |
| **Backend API & SSE** (`backend/`) | **Render** (Starter Web Service) or **Hetzner / DigitalOcean VPS** | Node.js >=20; VPS with mounted disk or Render Persistent Disk (`/var/data`). |
| **Database** | **MongoDB Atlas** (M0 Free for pilot, M2/M10 for growth) | Automated cloud snapshots + TLS connection string. |
| **Product Photos, Invoices & Backups** | **Render Persistent Disk** + optional **Cloudinary** / **S3/R2** | Store `UPLOAD_DIR` and `BACKUP_DIR` on persistent disk so container restarts never wipe images or JSON backups. |
| **Android Apps** | **Signed Release APKs / Google Play Store** | Build with `EXPO_PUBLIC_API_URL=https://api.yourdomain/api/v1`. |

---

## 2. Mandatory Backend Production Environment Variables (`.env`)

`backend/src/config/env.js` includes `validateProductionConfig()` which **refuses to boot** in `NODE_ENV=production` if critical secrets are missing or insecure:

```env
NODE_ENV=production
PORT=5001

# Strong unique random secrets (64+ hex chars via `openssl rand -hex 32`)
JWT_SECRET=<GENERATE_SECURE_64_CHAR_HEX>
ADMIN_BOOTSTRAP_SECRET=<GENERATE_STRONG_SECRET>

# Database (MongoDB Atlas URI)
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/khushi_kirana_prod?retryWrites=true&w=majority

# Strict CORS Whitelist (must NOT use localhost)
CUSTOMER_ORIGINS=https://khushikirana.in,https://www.khushikirana.in
ADMIN_ORIGINS=https://portal.khushikirana.in

# Persistent Storage Paths (mount persistent volume here)
UPLOAD_DIR=/var/data/khushi/uploads
BACKUP_DIR=/var/data/khushi/backups

# Payment Isolation
PAYMENT_MODE=test   # Change to 'live' ONLY after Razorpay KYC & live webhooks are verified

# Optional External Services (leave disabled until keys are procured)
SMS_PROVIDER=mock
# MSG91_AUTH_KEY=...
# RAZORPAY_KEY_ID=...
# RAZORPAY_KEY_SECRET=...
# RAZORPAY_WEBHOOK_SECRET=...
# GEMINI_API_KEY=...
```

---

## 3. Step-by-Step Deployment Order

### Step 1: Provision MongoDB Atlas
1. Create a MongoDB Atlas cluster in **Mumbai (`ap-south-1`)** for low latency to Lahar, MP.
2. Create a dedicated DB user (`khushi_api`) with strong random password.
3. Configure network access (render static outbound IP / VPS IP).

### Step 2: Deploy Backend API
1. Deploy `backend/` on Render / VPS with Node 20+.
2. Mount a Persistent Disk (e.g., `/var/data/khushi`) and set `UPLOAD_DIR` & `BACKUP_DIR`.
3. Verify `/api/v1/health` returns `{ status: "ok", paymentMode: "test" }`.
4. Bootstrap the **single Owner account** via authenticated `POST /api/v1/admin/auth/bootstrap-owner` (with header `x-admin-bootstrap-secret`), then configure the Lahar `StoreSettings` (pre-seed `npm run seed:catalog` ONLY if starting fresh and you want sample products in `demo_preview` first).
   - Note: `NODE_ENV=production` automatically blocks demo customer/staff account creation!

### Step 3: Deploy Customer & Admin Web Frontends
1. Build `frontend/` with `VITE_API_URL=https://api.yourdomain/api/v1`.
2. Build `admin-web/` with `VITE_API_URL=https://api.yourdomain/api/v1`.
3. Add SPA rewrite rule (`/* -> /index.html 200`) on Netlify/Vercel.
4. Upload the signed release `khushi-kirana-customer.apk` to `<UPLOAD_DIR or artifacts>/apk/` (or CDN URL saved in `StoreSettings.apkDownloadUrl`) so the **Download Android App** button works for customers.

### Step 4: Build Production Android APKs / AABs
1. Update `EXPO_PUBLIC_API_URL=https://api.yourdomain/api/v1` in `mobile-customer/.env.production` & `mobile-shopkeeper/.env.production`.
2. Generate a private release keystore (`keytool`) stored securely offline (never committed to Git).
3. Run `./gradlew :app:assembleRelease` (or `:app:bundleRelease` for Google Play Console).
4. Verify the JS bundle contains `https://api.yourdomain/api/v1` and **not** `127.0.0.1` or `192.168.x.x`.

---

## 4. Production Smoke Verification Before Announcing to Customers
- Verify SSL padlock (`https://`) on Customer Web, Admin Portal, and API.
- Verify CORS blocks unknown origins while allowing `CUSTOMER_ORIGINS` & `ADMIN_ORIGINS`.
- Verify customer registration/OTP, Direct Merchant UPI checkout (`pending` until owner confirms), pickup OTP verification, POS billing, and image upload persistence across a server restart.
