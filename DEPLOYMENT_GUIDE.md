# Khushi Kirana — Production Deployment, Android Signing & Cost Guide

## 1. Local & Same-Wi-Fi Pilot Startup
```bash
npm run install:all
MONGODB_URI=mongodb://127.0.0.1:27017/khushi_phase4_demo node backend/src/seeder.js --with-demo-accounts
MONGODB_URI=mongodb://127.0.0.1:27017/khushi_phase4_demo npm run dev:lan
```
- Customer Website: `http://127.0.0.1:5173/` (LAN URL printed automatically by `npm run dev:lan`)
- Private Shopkeeper Portal: `http://127.0.0.1:5174/`
- Backend API & OpenAPI Docs: `http://127.0.0.1:5001/api/docs`

---

## 2. Production Hosting Architecture & Realistic Monthly Cost Estimate

| Layer | Recommended Affordable Option | Free / Pilot Tier | Realistic Small-Business Production Cost / Month |
|---|---|---|---|
| **Customer Website** (`frontend/`) | Cloudflare Pages or Vercel Hobby/Pro | **₹0/mo** (Cloudflare Pages unlimited bandwidth) | **₹0** (`khushikirana.in`) |
| **Private Shopkeeper Portal** (`admin-web/`) | Cloudflare Pages + Cloudflare Access (`admin.khushikirana.in`) | **₹0/mo** | **₹0** (Protect with Zero Trust Email OTP) |
| **Backend API** (`backend/`) | Render Starter / Railway / Lightsail (`512 MB - 1 GB`) | Render Free sleeps on idle (**not** suitable for live store orders/SSE) | **₹600 – ₹900/mo** (`$7–$10/mo` always-on HTTPS container + cron) |
| **MongoDB Database** | MongoDB Atlas M0 (Pilot) → M2/M10 (`replica set` + backups) | **₹0** (M0 512 MB shared, up to ~20k orders) | **₹0 (Pilot) → ₹750–₹4,800/mo** (M2 shared discontinued in some regions; M0→Flex/M10 as catalog scales) |
| **Image & Invoice Media** | Cloudinary Free Tier (25 GB/mo) or S3 + CloudFront | **₹0/mo** (WebP compression keeps 2,000 SKUs < 250 MB) | **₹0 – ₹200/mo** |
| **Domain & HTTPS SSL** | Cloudflare Registrar / Namecheap (`.in` domain) | HTTPS included via Cloudflare | **₹70 – ₹100/mo** amortized (`~₹800–₹1,200/year`) |
| **AI Invoice OCR** | Built-in `local_ocr_deterministic` (Tesseract + Sharp + ExcelJS) + optional `Gemini 2.0 Flash` (`AI_DAILY_LIMIT=250`) | **₹0/mo** (local OCR & spreadsheet) | **₹0 – ₹150/mo** (`gemini-2.0-flash` optional for blurry/handwritten bills; capped via `AI_DAILY_LIMIT`) |
| **SMS OTP (India TRAI DLT)** | MSG91 / Fast2SMS / Twilio DLT India | **₹0** (dev stub ONLY; blocked in `production`) | **₹250 – ₹600/mo** (~₹0.18–₹0.25/SMS + ₹5,900 one-time DLT entity registration per 2–3 yrs) |
| **Razorpay Gateway Fees** | Razorpay Standard (0% setup, 2% TDR + GST on cards/wallets; UPI rules per RBI/PSP) | **₹0/mo** fixed (`PAYMENT_MODE=test`) | **₹0 fixed** + **~0%–2% per digital transaction** |
| **Android Play Console** | Google Play Developer Account (`$25` one-time) + Direct Customer APK hosting | Direct APK at `/downloads/khushi-kirana-customer.apk` (**₹0**) | **$25 one-time** (`~₹2,100`) for Play Store `.aab` |
| **Estimated Monthly Total** | **Always-On Pilot / Production** | **₹0** (LAN/Local Pilot) | **~₹1,000 – ₹2,500/month** (excl. payment TDR) |

---

## 3. Production Environment Configuration (`backend/.env.production.example`)
- Copy `backend/.env.production.example` to `backend/.env` on your server (never commit `.env` to Git).
- **Fail-Safe Enforcement (`validateProductionConfig`):** When `NODE_ENV=production`:
  - Server refuses to boot without strong `JWT_SECRET`.
  - `validateProductionConfig` flags missing HTTPS `CUSTOMER_APP_ORIGINS` / `ADMIN_APP_ORIGINS`, localhost `127.0.0.1` `MONGODB_URI`, and missing Razorpay keys when `PAYMENT_MODE=live`.
  - OTP endpoints never return `devOtp` or `testOtp` and fail safely with `503` if neither MSG91 nor Twilio credentials are configured.

---

## 4. Production Android Signing Keys, AAB & APK Migration

> **CRITICAL UPGRADE NOTICE FOR PILOT USERS:**  
> Existing local/emulator test APKs (`artifacts/apk/*.apk`) are signed with the **Android Debug** key (`CN=Android Debug`, `SHA-256: fac617...33b9c`). Android OS strictly blocks installing a production-signed APK/AAB over a debug-signed APK of the same package ID (`com.khushikirana.customer` / `com.khushikirana.shopkeeper`).  
> **Pilot users who installed the debug-signed test APK MUST uninstall the test app before installing the production release APK.**

### Generate Release Keystores (One-Time Offline Setup — Keep Offline & Backed Up!)
```bash
# 1. Customer App Release Keystore (com.khushikirana.customer)
keytool -genkeypair -v -storetype PKCS12 \
  -keystore mobile-customer/khushi-customer-release.keystore \
  -alias khushi-customer -keyalg RSA -keysize 2048 -validity 10000

# 2. Private Shopkeeper App Release Keystore (com.khushikirana.shopkeeper)
keytool -genkeypair -v -storetype PKCS12 \
  -keystore mobile-shopkeeper/khushi-shopkeeper-release.keystore \
  -alias khushi-shopkeeper -keyalg RSA -keysize 2048 -validity 10000
```

### Configure Gradle Signing Locally (Gitignored)
Copy `.example` files and fill your offline keystore passwords:
- `cp mobile-customer/android/keystore.properties.example mobile-customer/android/keystore.properties`
- `cp mobile-shopkeeper/android/keystore.properties.example mobile-shopkeeper/android/keystore.properties`

Both `android/app/build.gradle` files automatically detect `keystore.properties` and sign `:app:assembleRelease` (`.apk`) and `:app:bundleRelease` (`.aab` for Google Play Console). Increment `versionCode` and `versionName` in `android/app/build.gradle` before every release!

### Build Production APKs & Play Store AABs
```bash
# Set production HTTPS API base in mobile-customer/.env.local & mobile-shopkeeper/.env.local:
# EXPO_PUBLIC_API_URL=https://api.khushikirana.in/api/v1

cd mobile-customer/android
./gradlew :app:assembleRelease :app:bundleRelease

cd ../../mobile-shopkeeper/android
./gradlew :app:assembleRelease   # Keep khushi-kirana-shopkeeper APK strictly private!
```
