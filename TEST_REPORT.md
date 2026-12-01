# Khushi Kirana — Verification & Automated Test Report

**Verification Date:** 2026-12-01  
**Git Branch:** `dev/production-upgrade` (`main` untouched)  
**LAN Backend URL:** `http://192.168.31.242:5001/api/v1`

---

## 1. Backend Unit, E2E Acceptance, Stress, Business Simulation & Security Suite (`Vitest` + `Supertest` + MongoDB 7.0)
- **Command:** `npm test --prefix backend`
- **Result:** **5 Test Files Passed, 32/32 Tests Passed (`13.65s`)**
  1. `tests/phase6_production_qa.test.js` (`3/3` passed, `1914ms`, isolated `khushi_phase6_qa` DB):
     - Cross-customer address privacy (`PUT`/`DELETE`/`PATCH` on another customer's address returns `404`).
     - Cloudinary `CLOUDINARY_URL` parsing + WebP image compression & local/persistent fallback persistence.
     - `seeder.js --with-demo-accounts` refusal in `NODE_ENV=production`, strict CORS origin blocking/allowing in `production`, and HTTP 500 internal error + stack masking in `NODE_ENV=production`.
  2. `tests/phase5_simulation_qa.test.js` (`3/3` passed, `2499ms`, isolated `khushi_phase5_sim` DB):
     - Setup Wizard partial save/resume, `/api/admin/business-readiness`, demo catalog vs verified real inventory transition (`verified_live` hides unverified seed items).
     - Complete Kirana Business Day Simulation: weighted avg cost, wholesale tier pricing, Razorpay test payment verify + partial refund, COD delivery + cancellation stock restore, approved Digital Khata + repayment, walk-in POS sale, damaged stock adjustment, expense logging, P&L reconciliation, and full Backup Export -> Wipe -> Restore.
     - Pixel-rendered printed vs noisy/handwritten-style kachha bill PNG OCR checks (`tesseract_ocr_deterministic`) + `validateProductionConfig` fail-safe + SMS adapter production guard.
  3. `tests/acceptance.e2e.test.js` (`9/9` passed, `3323ms`).
  4. `tests/stress_security_ai.test.js` (`7/7` passed, `2811ms`).
  5. `tests/shared.unit.test.js` (`10/10` passed, `69ms`).

## 2. Playwright Chromium Real Browser E2E (`node tests/browser-e2e.mjs`)
- **Result:** **Exit 0 — 18/18 assertions passed** (`0` console errors, `0` page errors, `0` failed requests, `0` broken images, `0` overflow across `320, 360, 375, 390, 414, 768`px; customer load `1651ms`, products API `43ms`).
- Includes verified pickup order (`KK-20261201-5448`, OTP `941796`), Admin pickup packing/ready/OTP completion, footer `+91 9329341756` Call/WhatsApp links, live Admin Store Settings -> Customer website sync, Setup Wizard, and rural village address management.

## 3. Web Production Builds & Mobile Unit/Type Checks
- `frontend` Vite production build: **Passed (`1.48s`)**
- `admin-web` Vite production build: **Passed (`2.01s`)**
- `mobile-customer`: `tsc --noEmit` (`0` errors), `3/3` runtime tests passed.
- `mobile-shopkeeper`: `tsc --noEmit` (`0` errors), `3/3` runtime tests passed.

## 4. Native Android LAN Build, Bundle & Functional UI Verification (`emulator-5554`, `adbReverseActive: false`)
- **Customer APK:** `artifacts/apk/khushi-kirana-customer.apk` (`com.khushikirana.customer`, `versionName: 2.0.0`, `versionCode: 1`, `66,129,093` bytes, `Dec 1 16:28`).
- **Shopkeeper APK:** `artifacts/apk/khushi-kirana-shopkeeper.apk` (`com.khushikirana.shopkeeper`, `versionName: 2.0.0`, `versionCode: 1`, `87,120,179` bytes, `Dec 1 16:30`).
- **Bundle Security & URL Check:** Confirmed both release bundles embed `http://192.168.31.242:5001/api/v1`, contain zero `127.0.0.1:5001` references, and leave `khushi_network_security_strict.xml` (`cleartextTrafficPermitted="false"`) intact for `-PprodRelease=true`.
- **Download Endpoint Check:** `curl -sI http://192.168.31.242:5001/downloads/khushi-kirana-customer.apk` -> `HTTP/1.1 200 OK`, `Content-Length: 66129093`, `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate`.
- **Live Functional UI & Pickup Flow Check:**
  - `node tests/native-android-smoke.mjs`: **PASS** (`adbReverseActive: false`). Verified `166` products rendered in Hindi mode with crisp category PNG thumbnails, localized category pills & `"खाता"` tab, `"Oil"` search (`21` items, Dairy/Ghee `0`), Add to Basket & Lahar `477445` Pickup screen (`customer-home-hindi-catalog.png`, `customer-search-oil.png`, `customer-basket-lahar-pickup.png`).
  - Shopkeeper APK login & Orders Dashboard verified (`shopkeeper-lan-connected.png`, `shopkeeper-orders-dashboard.png`).
  - Full LAN E2E pickup order (`KK-20261201-7142`, OTP `450953`) verified end-to-end: inventory deducted (`120000 -> 119500`), Shopkeeper packed -> marked ready -> verified OTP -> order `completed`, payment `paid`.
  - *(Note: No physical USB Android device was connected via ADB; owner installation on physical Android phone over Wi-Fi is guided cleanly.)*
