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

- **Customers (`frontend` & `mobile-customer` APK):** Because SMS OTP gateways require TRAI DLT (~₹5,900) + per-SMS charges, both the web login ([`Login.jsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/frontend/src/pages/Login.jsx)) and mobile Account screen ([`AccountScreen.tsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-customer/src/screens/AccountScreen.tsx)) inspect `/api/v1/orders/store-config` (`authCapabilities.otpSmsEnabled`) and default to **Free Phone/Email + Password Sign-In and Registration** (`POST /api/v1/auth/register` & `/login`) when SMS is disabled (`OTP_PROVIDER=disabled`). In `NODE_ENV=production`, [`authController.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/controllers/authController.js) strictly blocks both `OTP_PROVIDER=disabled` and `OTP_PROVIDER=dev` (`HTTP 503`) unless verified MSG91/Twilio credentials are configured.
- **Owner & Shopkeeper Recovery:** Without SMS, [`authController.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/controllers/authController.js) supports cryptographic recovery via **Authenticator App TOTP (`totpCode`)** (recommended: enable free 2FA in portal!) or one-time host **`ADMIN_BOOTSTRAP_SECRET`**.
- **Notifications & WhatsApp:** In-app notification feeds + SSE realtime updates work at ₹0; customer WhatsApp support uses standard `https://wa.me/919329341756` click-to-chat (₹0, no Meta Business API bill).

---

## 3. Exact Free Cloud Deployment Steps

### Step 1: Client-Owned Free Accounts Setup
1. **MongoDB Atlas** -> In your Atlas account, create an isolated database user `khushi_prod_user` scoped with `readWrite` strictly on database **`khushi_kirana_prod`** -> under **Network Access**, allow your Render service's **Connect -> Outbound** CIDR IP ranges -> copy `MONGODB_URI`.
2. **Cloudinary** -> Copy your **API Environment variable** `cloudinary://API_KEY:API_SECRET@CLOUD_NAME`.
3. **Cloudflare Pages** (2 separate free projects):
   - **Customer Web (`https://khushi-kirana-shop.pages.dev`):** Root `.`, Build `npm install --prefix packages/shared && npm install --prefix frontend && npm run build --prefix frontend`, Output `frontend/dist`, Env `VITE_API_URL=https://khushi-kirana-api.onrender.com/api/v1`.
   - **Shopkeeper Portal (`https://khushi-kirana-portal.pages.dev`):** Root `.`, Build `npm install --prefix packages/shared && npm install --prefix admin-web && npm run build --prefix admin-web`, Output `admin-web/dist`, Env `VITE_API_URL=https://khushi-kirana-api.onrender.com/api/v1`.
4. **Render (`https://khushi-kirana-api.onrender.com`)** -> Connect repository via [`render.yaml`](file:///Users/arjunsinghrajawat/Desktop/khushi/render.yaml) (`plan: free`, `branch: dev/production-upgrade`). Set secret env vars:
   - `MONGODB_URI`, `CLOUDINARY_URL`
   - `CUSTOMER_APP_ORIGINS=https://khushi-kirana-shop.pages.dev`
   - `ADMIN_APP_ORIGINS=https://khushi-kirana-portal.pages.dev`
   - Leave `APK_DOWNLOAD_URL` unset until owner approves public customer APK release (`PAYMENT_MODE=test`, `OTP_PROVIDER=disabled`, `AI_PROVIDER=deterministic`; `JWT_SECRET`, `ADMIN_BOOTSTRAP_SECRET`, `BACKUP_ENCRYPTION_KEY` auto-generate).
   - Optional extra backup target: `BACKUP_GITHUB_REPO` (`owner/private-backups-repo`) + fine-grained PAT `BACKUP_GITHUB_TOKEN`.
5. **Initialize Owner Once:** Call `POST https://khushi-kirana-api.onrender.com/api/v1/admin/auth/bootstrap-owner` with header `x-admin-bootstrap-secret` -> log in at `https://khushi-kirana-portal.pages.dev` -> **enable 2FA** immediately!

### Step 2: Signed HTTPS Production Android APKs
1. Keep private release keystores offline outside Git (`mobile-customer/android/keystore.properties` & `mobile-shopkeeper/android/keystore.properties`, strictly `.gitignore`d):
   ```bash
   PROD_API_URL=https://khushi-kirana-api.onrender.com/api/v1 bash ./scripts/build-prod-android.sh
   ```
2. Outputs in `artifacts/prod-apk/`:
   - `khushi-kirana-customer-prod.apk` & `.aab` — publish to GitHub Release only after final owner approval, then set `APK_DOWNLOAD_URL`.
   - `khushi-kirana-shopkeeper-prod.apk` & `.aab` — install privately on the shopkeeper's Android phone only (**keep shopkeeper APK private**).
