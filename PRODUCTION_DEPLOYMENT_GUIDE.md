# Khushi Kirana — Production Deployment Guide (24/7 Cloud Setup)

This guide covers deploying **Khushi Kirana** to permanent HTTPS cloud hosting so the customer website, private shopkeeper portal, API, and mobile apps run **24/7 even when your MacBook is completely switched off**.

> **Important Guardrail:** Do NOT activate `PAYMENT_MODE=live`, deploy publicly, or publish sample demo items as real shop stock until Anil Singh provides real merchant UPI/inventory values and authorizes go-live.

---

## 1. Most Affordable Reliable Always-On Architecture

| Layer | Recommended Provider | Why It Was Selected |
| :--- | :--- | :--- |
| **Customer Website** (`frontend/`) | **Cloudflare Pages** (Free Tier) | Explicit commercial use permitted at **$0/mo**, unlimited bandwidth, auto HTTPS SSL, SPA routing via [`frontend/public/_redirects`](file:///Users/arjunsinghrajawat/Desktop/khushi/frontend/public/_redirects). |
| **Private Shopkeeper Portal** (`admin-web/`) | **Cloudflare Pages** (`portal.yourdomain`) | Private domain with `X-Robots-Tag: noindex, nofollow` & `X-Frame-Options: DENY` via [`admin-web/public/_headers`](file:///Users/arjunsinghrajawat/Desktop/khushi/admin-web/public/_headers) and [`admin-web/netlify.toml`](file:///Users/arjunsinghrajawat/Desktop/khushi/admin-web/netlify.toml). |
| **Backend API & SSE** (`backend/`) | **Render Starter** ($7/mo) + **2 GB Persistent Disk** ($0.50/mo) | Always-on (zero cold-start sleep when MacBook is off); declared in [`render.yaml`](file:///Users/arjunsinghrajawat/Desktop/khushi/render.yaml). Alternative: ₹500–₹700/mo Ubuntu VPS (Hetzner/DigitalOcean) with PM2 + Nginx. |
| **MongoDB Database** | **MongoDB Atlas M0** ($0 pilot) -> **Atlas Flex** ($8+/mo growth) | Hosted in `ap-south-1` (Mumbai) for fast Lahar latency; automatic Atlas backups on Flex tier. |
| **Persistent Images & Backups** | **Render Disk (`/var/data/uploads`)** + optional **Cloudinary / Cloudflare R2** | `UPLOAD_DIR=/var/data/uploads` and `BACKUP_DIR=/var/data/uploads/backups` survive container rebuilds/restarts; weekly off-site JSON snapshots downloadable or syncable to Cloudflare R2 (10 GB free). |
| **Health Monitoring** | **UptimeRobot / BetterStack** (Free 5-min ping) | Monitor `https://api.yourdomain/api/v1/health` (returns HTTP `200` with `db: "connected"`, or HTTP `503` if MongoDB disconnects in production). |
| **Android Apps** | **Signed HTTPS APKs / Play Store AABs** | Built via [`scripts/build-prod-android.sh`](file:///Users/arjunsinghrajawat/Desktop/khushi/scripts/build-prod-android.sh) using `-PprodRelease=true` (`khushi_network_security_strict.xml`, HTTPS only). |

---

## 2. Exact Backend Production Environment Variables (`backend/.env.production.example`)

[`env.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/config/env.js) (`validateProductionConfig`) **refuses to boot** in `NODE_ENV=production` if secrets, Atlas DB, or production origins are missing or contain `localhost`/`127.0.0.1`:

```env
NODE_ENV=production
PORT=5001
HOST=0.0.0.0

# Database (MongoDB Atlas Mumbai ap-south-1)
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/khushi_kirana_prod?retryWrites=true&w=majority

# Mandatory Strong Secrets (32+ chars random; `openssl rand -hex 32`)
JWT_SECRET=<GENERATE_64_CHAR_HEX>
ADMIN_BOOTSTRAP_SECRET=<GENERATE_STRONG_ONE_TIME_SECRET>

# Exact HTTPS Origins (must NOT contain localhost or 127.0.0.1)
CUSTOMER_APP_ORIGINS=https://khushikirana.in,https://www.khushikirana.in
ADMIN_APP_ORIGINS=https://portal.khushikirana.in

# Persistent Disk Paths & Automated Backup Cadence
UPLOAD_DIR=/var/data/uploads
BACKUP_DIR=/var/data/uploads/backups
BACKUP_INTERVAL_MS=86400000
CLOUDINARY_URL=

# Keep test until owner authorizes live Razorpay KYC; Direct Merchant UPI works without Razorpay live mode
PAYMENT_MODE=test
# RAZORPAY_KEY_ID=
# RAZORPAY_KEY_SECRET=
# RAZORPAY_WEBHOOK_SECRET=

# OTP SMS Provider in production (`msg91` or `twilio`)
OTP_PROVIDER=msg91
# MSG91_AUTH_KEY=
# MSG91_TEMPLATE_ID=

# Customer APK direct download link (version endpoint: GET /api/v1/app/version)
APK_DOWNLOAD_URL=https://api.khushikirana.in/downloads/khushi-kirana-customer.apk
```

---

## 3. Step-by-Step Deployment Checklist

### Step 1: Provision MongoDB Atlas (`ap-south-1` Mumbai)
1. Create Atlas M0 cluster (`$0`) or Atlas Flex (`~$8+/mo`) in Mumbai.
2. Create DB user `khushi_api` with strong password and allow Render egress IPs (or restricted VPC/CIDR).

### Step 2: Deploy Backend on Render (`render.yaml`)
1. Connect Git repo -> select [`render.yaml`](file:///Users/arjunsinghrajawat/Desktop/khushi/render.yaml).
2. Add `MONGODB_URI` (and `MSG91_AUTH_KEY` / `MSG91_TEMPLATE_ID` once DLT approved) in Render Secret Env Vars.
3. Confirm Persistent Disk mounts at `/var/data/uploads` with `UPLOAD_DIR=/var/data/uploads` and `BACKUP_DIR=/var/data/uploads/backups`.
4. Verify `GET https://api.yourdomain/api/v1/health` returns `{ status: "ok", db: "connected", storage: "persistent_disk", backupDirConfigured: true }`.
5. Initialize the single Owner login once via `POST /api/v1/admin/auth/bootstrap-owner` (header `x-admin-bootstrap-secret`), then configure Lahar `StoreSettings` (real inventory onboarding stays in `demo_preview` until shop verification).

### Step 3: Deploy Customer & Admin Web Frontends (Cloudflare Pages)
1. **Customer Project (`frontend`):** Build command `npm install --prefix packages/shared && npm install --prefix frontend && npm run build --prefix frontend`, output dir `frontend/dist`, env var `VITE_API_URL=https://api.yourdomain/api/v1`.
2. **Private Admin Project (`admin-web`):** Separate project on private subdomain (`portal.yourdomain`), build command `npm install --prefix packages/shared && npm install --prefix admin-web && npm run build --prefix admin-web`, output dir `admin-web/dist`, env var `VITE_API_URL=https://api.yourdomain/api/v1`.

### Step 4: Production Android Keystores, Signing & App Updates
1. Generate private release keystores offline using Java `keytool` (one for Customer app, one for Shopkeeper app — store backups securely offline; `.gitignore` blocks all `*.keystore` and `keystore.properties` files from Git):
   ```bash
   keytool -genkey -v -keystore mobile-customer/android/app/khushi-release.keystore -alias khushi-key -keyalg RSA -keysize 2048 -validity 10000
   keytool -genkey -v -keystore mobile-shopkeeper/android/app/khushi-shopkeeper-release.keystore -alias khushi-shopkeeper-key -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Copy [`mobile-customer/android/keystore.properties.example`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-customer/android/keystore.properties.example) and [`mobile-shopkeeper/android/keystore.properties.example`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-shopkeeper/android/keystore.properties.example) to `keystore.properties` with actual passwords.
3. Build HTTPS-strict signed APKs & Play Store AAB bundles:
   ```bash
   PROD_API_URL=https://api.yourdomain/api/v1 bash ./scripts/build-prod-android.sh
   ```
   - `build.gradle` fails immediately if `-PprodRelease=true` is run without `keystore.properties` (cannot accidentally sign with `debug.keystore`).
4. **Application Updates Procedure:** Bump `versionCode` (+1) and `versionName` in `mobile-*/android/app/build.gradle`, rebuild via `build-prod-android.sh`, upload `.aab` to Google Play Console (or update `khushi-kirana-customer.apk` + `APK_DOWNLOAD_URL`), and update version metadata in [`server.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/server.js) (`/api/v1/app/version`).
