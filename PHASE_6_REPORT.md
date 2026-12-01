# Khushi Kirana — Phase 6 Final Production Deployment & Launch Report

**Date:** 2026-12-01  
**Branch:** `dev/production-upgrade` (`main` untouched)  
**Verified Prior Commit:** `3c614ac`  
**Business Contact & WhatsApp:** `+91 9329341756` (`tel:+919329341756`, `https://wa.me/919329341756`)

---

## 1. Recommended Production Architecture & Monthly/Annual Cost Estimate

| Surface / Resource | Recommended Provider & Configuration | Monthly Cost | Annual Cost Estimate | Persistence & Security Mechanism |
|---|---|---|---|---|
| **Customer Website** (`frontend/`) | **Cloudflare Pages** (or **Netlify**, config: [`netlify.toml`](file:///Users/arjunsinghrajawat/Desktop/khushi/netlify.toml)) at `khushikirana.in` | **₹0** | **₹0** | Zero admin routes/APIs, strict HTTPS, global India edge CDN |
| **Private Shopkeeper Portal** (`admin-web/`) | **Netlify** ([`admin-web/netlify.toml`](file:///Users/arjunsinghrajawat/Desktop/khushi/admin-web/netlify.toml)) or **Cloudflare Pages** + Zero Trust OTP at `portal.khushikirana.in` | **₹0** | **₹0** | `X-Robots-Tag: noindex, nofollow`, `X-Frame-Options: DENY`, separate `admin-web` build + 2FA |
| **Backend API** (`backend/`) | **Render Starter Web Service** ([`render.yaml`](file:///Users/arjunsinghrajawat/Desktop/khushi/render.yaml)) or Railway Always-On | **₹600 – ₹900** | **₹7,200 – ₹10,800** | Always-on HTTPS (no cold-sleep), `/api/health` check, `/var/data/uploads` persistent disk (`UPLOAD_DIR`) |
| **MongoDB Database** | **MongoDB Atlas** (`M0` free pilot -> `Flex / M10` automated snapshots) | **₹0** (Pilot) -> **₹750+** | **₹0 – ₹9,000+** | Network IP allowlist, SCRAM-SHA-256 auth, automated snapshots + JSON backup/restore |
| **Persistent Image Storage** | **Cloudinary** (`CLOUDINARY_URL`) + `/var/data/uploads` fallback ([`mediaService.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/services/mediaService.js)) | **₹0** | **₹0** (Free 25 credits/mo) | Sharp EXIF strip + compressed `< 40 KB` WebP survives container redeploys |
| **Domain & DNS** | `.in` domain on Cloudflare Registrar | ~**₹85** amortized | ~**₹800 – ₹1,000** | DNSSEC, Universal SSL, DDoS mitigation |
| **SMS OTP (TRAI DLT)** | **MSG91 / Twilio DLT** ([`smsProviderAdapter.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/services/smsProviderAdapter.js)) | **₹250 – ₹600** (usage) | **₹3,000 – ₹7,200** + DLT fee | Blocks OTP leakage in `production`; expires in 5 min, locks after 5 attempts |
| **AI Invoice OCR** | Built-in `tesseract_ocr_deterministic` + optional `Gemini 2.0 Flash` (`AI_DAILY_LIMIT=250`) | **₹0** (Local) – **₹150** | **₹0 – ₹1,800** | Local OCR works offline free; external API optional with hard daily cap |
| **Customer & Shopkeeper APKs** | Direct download `/downloads/khushi-kirana-customer.apk` + Play Console AAB (Customer only) | **₹0** | **$25 one-time (~₹2,100)** | Shopkeeper APK stays **strictly private**; never published publicly |
| **TOTAL OPERATING ESTIMATE** | **Local Wi-Fi Pilot / Production Cloud** | **₹0 (Pilot)** / **~₹935 – ₹2,500** | **~₹11,200 – ₹30,000** | Excluding Razorpay card/wallet TDR (`0%` on cash/store UPI QR/Khata) |

> **Why Render Free Tier Is Not Recommended For Production:** Render's free tier sleeps after 15 minutes of inactivity, breaking SSE live shopkeeper order notifications and causing 30s+ cold starts for village shoppers. Render Starter + `CLOUDINARY_URL` + MongoDB Atlas keeps everything fast, persistent, and resilient.

---

## 2. Production Android Applications & Signing Status

| Check | Status | Details |
|---|---|---|
| **Localhost / HTTP Fallback Removal** | **Implemented & Verified** | Both [`mobile-customer/src/services/api.ts`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-customer/src/services/api.ts) and [`mobile-shopkeeper/src/services/api.ts`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-shopkeeper/src/services/api.ts) use HTTPS (`https://api.khushikirana.in/api/v1`) whenever `!__DEV__`, reserving `10.0.2.2` strictly for local `__DEV__`. |
| **Strict Production HTTPS Network Policy** | **Implemented & Verified** | Added `khushi_network_security_strict.xml` (`cleartextTrafficPermitted="false"`, zero `127.0.0.1` / `10.0.2.2` exceptions) activated automatically via `-PprodRelease=true` in [`scripts/build-production-android.sh`](file:///Users/arjunsinghrajawat/Desktop/khushi/scripts/build-production-android.sh), preserving local emulator testing without `-PprodRelease`. |
| **Launcher Icons, Splash & Permissions** | **Verified** | Adaptive icons (`mipmap-mdpi` through `mipmap-xxxhdpi` WebP), green splash screen (`#15803d`), `POST_NOTIFICATIONS`, and Customer GPS location permissions (`ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION`) configured in `app.json` + `AndroidManifest.xml`. |
| **APK Signing Status** | **Debug-Signed (Test Only); Production Keystore Hooks Ready** | `artifacts/apk/khushi-kirana-customer.apk` (`59M`) and `artifacts/apk/khushi-kirana-shopkeeper.apk` (`79M`) are currently **debug-signed** (`CN=Android Debug`, `SHA-256: fac617...33b9c`) for emulator & LAN testing. Gitignored `keystore.properties` Gradle signing blocks and `build-production-android.sh` are ready once owner generates offline `.keystore` keys. |
| **Migration From Debug-Signed APK** | **Documented** | Pilot testers with the debug-signed test APK **must uninstall it first** before installing the production-signed APK/AAB because Android enforces signature equality per package ID (`com.khushikirana.customer`, `com.khushikirana.shopkeeper`). |

---

## 3. Requirement Classification Matrix

| Status Category | Covered Scope |
|---|---|
| **Implemented and Tested** | Pickup-first ordering + QR/OTP handover + rescheduling; optional Home Delivery toggle; village/mohalla/GPS address management & cross-customer isolation (`404`); DB-driven `+91 9329341756` contact & live Store Settings sync; First-Time Shopkeeper Setup Wizard + Readiness Checklist; Demo vs `verified_live` catalog transition; weighted-average cost & wholesale tier pricing; local Sharp+Tesseract OCR (`eng`+`hin`)+ExcelJS/PDF scanner; atomic loose inventory concurrency; Razorpay test HMAC verify/webhook/refund; POS counter billing & offline queue; append-only Digital Khata; P&L & Expenses; JSON Backup export & isolated DB restore; Cloudinary signed WebP adapter + persistent disk config; `NODE_ENV=production` fail-safe, demo seeder block & 500 stack masking; CI, Render & Netlify blueprints. |
| **Implemented But Verified Locally / Emulator Only** | Cloudinary HTTPS upload (`parseCloudinaryUrl` unit-tested, live cloud upload requires `CLOUDINARY_URL`); Android native APKs tested cleanly on `emulator-5554` (`sdk_gphone64_arm64`) and Chrome `320px–768px` responsive viewports; real production HTTPS `.aab` script (`scripts/build-production-android.sh`) ready. |
| **Blocked By External Credentials / Hardware / Approvals** | (1) Live Razorpay merchant KYC keys & sandbox/live activation (`PAYMENT_MODE=live`); (2) TRAI DLT entity/template registration + MSG91/Twilio OTP credentials; (3) Optional `GEMINI_API_KEY` / `OPENAI_API_KEY` for remote multimodal handwriting OCR; (4) Offline production Android keystores (`keystore.properties`) & Google Play Console AAB upload; (5) Testing on physical Android handsets over mobile data + observing actual village shoppers & shopkeeper pilot (`PILOT_TESTING_GUIDE_HI.md`); (6) Owner authorization to purchase domain/hosting & go live publicly. |

---

## 4. Final Security Verification Checklist
- [x] **Production Auth & Fail-Safe Startup:** `validateProductionConfig` + `server.js` abort boot in `NODE_ENV=production` if strong `JWT_SECRET`, managed `MONGODB_URI`, strict CORS origins, or live payment secrets (when `PAYMENT_MODE=live`) are missing.
- [x] **No Demo Credentials In Production:** `seeder.js --with-demo-accounts` exits with error code `1` when `NODE_ENV=production`.
- [x] **Production Error Masking:** Express error middleware strips stack traces and replaces HTTP 500 internal errors with `'Internal server error'` when `NODE_ENV=production`.
- [x] **Customer Address & Price Privacy:** Cross-customer address `PUT`/`DELETE`/`PATCH` returns `404`; `Product.toCustomerDTO` and `Order.toCustomerDTO` strip purchase costs, weighted costs, suppliers, margins, and pricing rules.
- [x] **OTP & Admin Portal Isolation:** SHA-256 hashed 5-minute OTP, 5-attempt lockout (`429`), rate limits (`authRateLimiter`, `apiRateLimiter`), zero `devOtp`/`testOtp` in `production`, separate `admin-web` build (`noindex, nofollow`, `X-Frame-Options: DENY`), TOTP 2FA, and strict RBAC.
- [x] **Cloudinary & Uploads Security:** Sharp magic-byte validation + EXIF stripping; `npm audit --prefix backend --omit=dev` shows `0` critical and `0` high vulnerabilities.

---

## 5. Exact Decisions, Accounts & Credentials Needed From Owner Before Public Launch
1. **Store Business Details:** Enter actual verified Shop Address, Landmark, Google Maps URL, Opening Hours, GSTIN (if registered), Delivery PINs (if enabling delivery), and verify real SKUs in **Setup Wizard** -> click **"Publish Only Verified Real Items"**.
2. **Domain & Hosting Approval:** Approve `.in` domain purchase (`~₹900/yr`), MongoDB Atlas (`M0` -> `Flex/M10`), Render Starter (`$7/mo`), and free Cloudflare Pages / Netlify accounts + free Cloudinary account (`CLOUDINARY_URL`).
3. **External Integration Credentials (stored ONLY in server env, never Git):**
   - **Razorpay:** Sandbox/Test keys first, then Live keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) after merchant KYC approval + explicit `PAYMENT_MODE=live` confirmation.
   - **SMS OTP:** TRAI DLT registration + `MSG91_AUTH_KEY` & `MSG91_TEMPLATE_ID` (or Twilio keys).
   - **Optional AI & Push:** `GEMINI_API_KEY` (optional multimodal OCR) and Firebase `google-services.json` (background Android push notifications).
4. **Offline Production Android Signing & Physical Pilot:** Generate offline `.keystore` files, copy `keystore.properties`, run `EXPO_PUBLIC_API_URL=https://api.<domain>/api/v1 ./scripts/build-production-android.sh`, and conduct physical phone pilot using [`PILOT_TESTING_GUIDE_HI.md`](file:///Users/arjunsinghrajawat/Desktop/khushi/PILOT_TESTING_GUIDE_HI.md).
