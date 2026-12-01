# Khushi Kirana — Zero-Recurring-Cost Free Cloud Deployment Guide

This guide configures **Khushi Kirana** to run 100% independently of the developer's MacBook using **verified ₹0/month free-tier infrastructure** with HTTPS certificates, provider subdomains, persistent product images, encrypted off-site backups, and direct APK distribution.

> **Important Guardrails:**
> - **Do NOT enable fake keep-alive cron pings** against Render Free (respect provider terms; free-tier cold start after 15 mins idle takes ~50s on first wakeup).
> - Keep `PAYMENT_MODE=test` until Anil Singh provides real merchant UPI/bank confirmation; Direct Merchant UPI (`upi_direct`) and Cash at Pickup operate immediately at **0% gateway fee**.
> - Keep `demo_preview` inventory isolated until real shop prices and quantities are verified.

---

## 1. Selected ₹0/Month Free-Tier Stack (2026 Verified)

| Component | Provider & Free Tier | Commercial Terms | Free Limits & Caveats |
| :--- | :--- | :--- | :--- |
| **Customer Website** (`frontend/`) | **Cloudflare Pages Free** (`*.pages.dev`) | Commercial use explicitly allowed; no credit card required | Unlimited bandwidth & sites; 500 builds/month; SPA rewrite in [`frontend/public/_redirects`](file:///Users/arjunsinghrajawat/Desktop/khushi/frontend/public/_redirects). |
| **Private Shopkeeper Portal** (`admin-web/`) | **Cloudflare Pages Free** (`*.pages.dev`) | Commercial use explicitly allowed | Private unlinked subdomain with `noindex, nofollow` & `X-Frame-Options: DENY` via [`admin-web/public/_headers`](file:///Users/arjunsinghrajawat/Desktop/khushi/admin-web/public/_headers). |
| **Backend API & SSE** (`backend/`) | **Render Free Web Service** (`*.onrender.com`) | Allowed for preview/pilot; official note advises paid Starter ($7/mo) for heavy production SLA | 750 instance hrs/mo, 512 MB RAM, **sleeps after 15 min inactivity (~50s cold start)**, **ephemeral disk** (resets on redeploy/sleep). |
| **MongoDB Database** | **MongoDB Atlas M0 Free** (`ap-south-1` Mumbai) | Allowed for startup/pilot | **512 MB** hard storage cap, shared RAM/CPU, max **500** concurrent connections, **no Atlas automated cloud backups** on M0. |
| **Product Images & QR Photos** | **Cloudinary Free** (`CLOUDINARY_URL`) | Commercial production allowed; no credit card required | **25 monthly credits** (~1 credit = 1 GB storage or 1 GB delivery or 1,000 transforms); pauses delivery if exhausted rather than surprise-billing. |
| **Off-Site Database Backups** | **AES-256-GCM Encrypted** snapshots pushed to **Cloudinary Raw (`type: authenticated`)** or **Private GitHub Repo** + **Manual Owner JSON Download** | Zero cost; no credit card required | Backs up all **18 MongoDB collections** (`StoreSettings`, `Product`, `User`, `Supplier`, `SupplierInvoice`, `PurchaseOrder`, `PricingRule`, `Coupon`, `Order`, `Expense`, `KhataLedgerEntry`, `InventoryBatch`, `StockMovement`, `PosShift`, `PaymentTransaction`, `Refund`, `WebhookEvent`, `AuditLog`). |
| **Customer APK Hosting** | **GitHub Releases Free** (`APK_DOWNLOAD_URL`) | Free public release assets up to 2 GB | Avoids Cloudflare Pages' 25 MiB per-file limit (`khushi-kirana-customer.apk` is ~63–66 MB) and survives Render Free restarts. |

---

## 2. Authentication, Recovery & Notifications Without Paid SMS

- **Customers (`frontend` & `mobile-customer` APK):** Because SMS OTP gateways require TRAI DLT (~₹5,900) + per-SMS charges, both the web login ([`Login.jsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/frontend/src/pages/Login.jsx)) and mobile Account screen ([`AccountScreen.tsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-customer/src/screens/AccountScreen.tsx)) inspect `/api/v1/orders/store-config` (`authCapabilities.otpSmsEnabled`) and automatically default to **Free Phone/Email + Password Sign-In and Registration** (`POST /api/v1/auth/register` & `/login`) when SMS is disabled (`OTP_PROVIDER=dev`).
- **Owner & Shopkeeper Recovery:** Without SMS, [`authController.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/controllers/authController.js) supports cryptographic recovery via **Authenticator App TOTP (`totpCode`)** (recommended: enable free 2FA in portal!) or one-time host **`ADMIN_BOOTSTRAP_SECRET`**.
- **Notifications & WhatsApp:** In-app notification feeds + SSE realtime updates work at ₹0; customer WhatsApp support uses standard `https://wa.me/919329341756` click-to-chat (₹0, no Meta Business API bill).

---

## 3. Exact Free Cloud Deployment Steps

### Step 1: Client-Owned Free Accounts Setup
1. **MongoDB Atlas** -> Create free **M0 cluster** in `ap-south-1 (Mumbai)` -> create DB user `khushi_api` -> allow access (`0.0.0.0/0` temporary or Render IPs) -> copy `MONGODB_URI`.
2. **Cloudinary** -> Create free account (no card) -> copy **API Environment variable** `cloudinary://API_KEY:API_SECRET@CLOUD_NAME`.
3. **Render** -> Connect repository via [`render.yaml`](file:///Users/arjunsinghrajawat/Desktop/khushi/render.yaml) (`plan: free`). Set secret env vars:
   - `MONGODB_URI`, `CLOUDINARY_URL`
   - `CUSTOMER_APP_ORIGINS=https://<customer-pages>.pages.dev`
   - `ADMIN_APP_ORIGINS=https://<admin-pages>.pages.dev`
   - `APK_DOWNLOAD_URL=https://github.com/<owner>/<repo>/releases/download/v2.0.0/khushi-kirana-customer.apk`
   - Optional extra backup target: `BACKUP_GITHUB_REPO` (`owner/private-backups-repo`) + fine-grained PAT `BACKUP_GITHUB_TOKEN`.
   - `PAYMENT_MODE=test`, `OTP_PROVIDER=dev`. (`JWT_SECRET`, `ADMIN_BOOTSTRAP_SECRET`, `BACKUP_ENCRYPTION_KEY` auto-generate cleanly).
4. **Cloudflare Pages** (2 separate projects from the same repo):
   - **Customer Web:** Root `.`, Build `npm install --prefix packages/shared && npm install --prefix frontend && npm run build --prefix frontend`, Output `frontend/dist`, Env `VITE_API_URL=https://<render-app>.onrender.com/api/v1`.
   - **Shopkeeper Portal (Private):** Root `.`, Build `npm install --prefix packages/shared && npm install --prefix admin-web && npm run build --prefix admin-web`, Output `admin-web/dist`, Env `VITE_API_URL=https://<render-app>.onrender.com/api/v1`.
5. **Initialize Owner Once:** Call `POST https://<render-app>.onrender.com/api/v1/admin/auth/bootstrap-owner` with header `x-admin-bootstrap-secret` -> log in to Shopkeeper Portal -> **enable 2FA** immediately!

### Step 2: Signed HTTPS Production Android APKs
1. Generate private release keystores locally (kept offline outside Git):
   ```bash
   keytool -genkey -v -keystore mobile-customer/android/app/khushi-release.keystore -alias khushi-key -keyalg RSA -keysize 2048 -validity 10000
   keytool -genkey -v -keystore mobile-shopkeeper/android/app/khushi-shopkeeper-release.keystore -alias khushi-shopkeeper-key -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Fill `mobile-customer/android/keystore.properties` & `mobile-shopkeeper/android/keystore.properties` (from `.example`).
3. Run:
   ```bash
   PROD_API_URL=https://<render-app>.onrender.com/api/v1 bash ./scripts/build-prod-android.sh
   ```
4. Upload `khushi-kirana-customer-prod.apk` (renamed `khushi-kirana-customer.apk`) to GitHub Release `v2.0.0` (matching `APK_DOWNLOAD_URL`), and install `khushi-kirana-shopkeeper-prod.apk` directly on the shopkeeper's Android phone only (**keep shopkeeper APK private**).
