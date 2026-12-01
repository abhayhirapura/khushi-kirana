# Khushi Kirana — Phase 4 Native APK, Handover & Verification Report

**Date:** 2026-12-01  
**Branch:** `dev/production-upgrade` (keep `main` untouched)  
**Handover Baseline Commit:** `8cd8853`

---

## 1. Agent Handover Summary & Changes Preserved
See full handover record in [`AGENT_HANDOVER_REPORT.md`](file:///Users/arjunsinghrajawat/Desktop/khushi/AGENT_HANDOVER_REPORT.md).
- **Preserved Codex Changes:**
  - [`.gitignore`](file:///Users/arjunsinghrajawat/Desktop/khushi/.gitignore) (`/mobile-customer/.env.local`, `/mobile-shopkeeper/.env.local`).
  - [`backend/src/server.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/server.js) (`process.env.HOST` bind option).
  - Prebuilt native Android Gradle directories (`mobile-customer/android/`, `mobile-shopkeeper/android/`) & local demo overrides (`EXPO_PUBLIC_API_URL=http://127.0.0.1:5001/api/v1`).
  - [`tests/native-android-smoke.mjs`](file:///Users/arjunsinghrajawat/Desktop/khushi/tests/native-android-smoke.mjs).
- **Native Build & UI Regressions Resolved During Phase 4:**
  1. **Kotlin Compiler Version Mismatch:** Fixed `classpath('org.jetbrains.kotlin:kotlin-gradle-plugin')` in both [`mobile-customer/android/build.gradle`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-customer/android/build.gradle) and [`mobile-shopkeeper/android/build.gradle`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-shopkeeper/android/build.gradle) to `$kotlinVersion` (`1.9.25`), resolving Compose Compiler `1.5.15` compilation error in `:expo-modules-core:compileReleaseKotlin`.
  2. **Release Lint (`NetworkSecurityConfig`) Failure:** Added `includeSubdomains="false"` to `127.0.0.1` and `10.0.2.2` entries in `khushi_network_security.xml` for both apps, passing `:app:lintVitalRelease`.
  3. **Android Bottom Tab Bar Icons & SVG Thumbnails:** Added explicit crisp icons (`tabBarIcon`) in [`mobile-customer/src/App.tsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-customer/src/App.tsx) & [`mobile-shopkeeper/src/App.tsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-shopkeeper/src/App.tsx) eliminating crossed-box placeholders (`☒`), and added raster/category fallback rendering for `.svg` items in [`HomeScreen.tsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-customer/src/screens/HomeScreen.tsx).
  4. **Invoice AI Engine Persistence & Safe Customer APK Delivery:** Added `aiProviderUsed` field to `SupplierInvoice` ([`Supplier.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/models/Supplier.js) + [`invoiceScannerService.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/services/invoiceScannerService.js)) and added `/downloads/khushi-kirana-customer.apk` (only when customer APK file exists; shopkeeper APK stays strictly private) plus [`scripts/dev-lan.mjs`](file:///Users/arjunsinghrajawat/Desktop/khushi/scripts/dev-lan.mjs) (`npm run dev:lan`) for same-Wi-Fi smartphone testing.

---

## 2. Actual Android Release APK Build & Emulator Verification

| Application | Package ID | Actual APK Paths | Size | Signature (`apksigner`) | Emulator Result (`emulator-5554`) |
|---|---|---|---|---|---|
| **Khushi Kirana Customer** | `com.khushikirana.customer` | `mobile-customer/android/app/build/outputs/apk/release/app-release.apk`<br>`artifacts/apk/khushi-kirana-customer.apk` | **61,343,711 bytes** (`59 MB`) | APK Signature Scheme v2 verified (`RSA 2048-bit`, `CN=Android Debug`, `SHA-256: fac617...33b9c`) | Installed, launched (`994ms`), stayed alive, fetched catalog from `http://127.0.0.1:5001/api/v1` via `adb reverse`, rendered products & tabs cleanly |
| **Khushi Kirana Shopkeeper** | `com.khushikirana.shopkeeper` | `mobile-shopkeeper/android/app/build/outputs/apk/release/app-release.apk`<br>`artifacts/apk/khushi-kirana-shopkeeper.apk` | **82,318,937 bytes** (`79 MB`) | APK Signature Scheme v2 verified (`RSA 2048-bit`, `CN=Android Debug`, `SHA-256: fac617...33b9c`) | Installed, launched (`1359ms`), stayed alive, rendered Private Login (`Private Login` / `Staff Email` / `Password`) cleanly |

- **Captured Emulator Screenshots (`artifacts/screenshots/`):**
  - `artifacts/screenshots/android-customer-home.png`
  - `artifacts/screenshots/android-shopkeeper-login.png`

---

## 3. Running Local Services, Same-Wi-Fi LAN Access & Demo Accounts

| Surface | Local URL | Same-Wi-Fi URL (Mac LAN IP: `192.168.31.242`) | Notes |
|---|---|---|---|
| **Customer Website** | `http://127.0.0.1:5173/` | `http://192.168.31.242:5173/` | Pickup-first storefront, Hindi/English/Hinglish/Gujarati, valid customer APK download button in footer |
| **Private Shopkeeper Website** | `http://127.0.0.1:5174/` | `http://192.168.31.242:5174/` | Separate admin/POS portal (Simple & Advanced modes) |
| **Backend API & OpenAPI Docs** | `http://127.0.0.1:5001/api/health`<br>`http://127.0.0.1:5001/api/docs` | `http://192.168.31.242:5001/api/v1` | `PAYMENT_MODE=test` (simulated HMAC; live payments disabled) |
| **Database (`MongoDB 7.0`)** | `mongodb://127.0.0.1:27017/khushi_phase4_demo` | — | Seeded: `4 categories, 166 kirana products (763 variants)` |
| **Customer APK Download (Local Dev)** | `http://127.0.0.1:5173/downloads/khushi-kirana-customer.apk` | `http://192.168.31.242:5001/downloads/khushi-kirana-customer.apk` | Shopkeeper APK (`artifacts/apk/khushi-kirana-shopkeeper.apk`) is kept **strictly private** |

- **Demo Login Instructions (`khushi_phase4_demo` — Local Development Only):**
  - **Customer Account (Password):** `customer@khushikirana.local` / `KhushiUser#2026!` (or Mobile OTP on `9999988888` using the dev OTP displayed in API response/console; never exposed in `NODE_ENV=production`).
  - **Private Shopkeeper Owner Portal (`admin-web` & `Khushi Kirana Shopkeeper` APK):** `owner@khushikirana.local` / `KhushiOwner#2026!`.

---

## 4. Test, Build, Performance & Security Verification Results

1. **Backend Automated Suite (`npm test --prefix backend`):**
   - **3/3 Test Files Passed, 25/25 Tests Passed (`8.41s`)**:
     - `tests/acceptance.e2e.test.js`: `9/9` passed (`3277ms`)
     - `tests/stress_security_ai.test.js`: `6/6` passed (`2867ms`, including **1,040-variant pricing stress** in `456ms`, `>=95%` printed & handwritten synthetic OCR benchmarks, **real pixel-based PNG Tesseract OCR** with Sharp preprocessing in `664ms`, WebP upload + spoofed file `400` block, stale cart validation, OTP brute-force lockout `429`, NoSQL injection `400`)
     - `tests/shared.unit.test.js`: `10/10` passed (`39ms`)
2. **Playwright Chromium Real Browser E2E (`node tests/browser-e2e.mjs`):**
   - **Exit 0 — 14/14 assertions passed**: `0` console errors, `0` page errors, `0` 5xx failures, `0` broken images, `0` horizontal overflow across `320, 360, 375, 390, 414, 768`px & desktop; verified mobile bottom navigation bar, all 4 languages, `Download Android App` customer footer link (with zero shopkeeper APK exposure), checkout, pickup rescheduling, shopkeeper reminder, OTP handover, compressed WebP photo upload, POS receipt, and invoice scanner.
   - Measured Browser Performance: Initial load `1700 ms`, catalog `/api/products?page=1&limit=24` `47 ms`.
3. **Production Web Builds & Mobile Runtime Tests:**
   - `frontend` Vite build: `1.72s` (`index-BQWH3aQJ.js` `352.14 kB` + code-split lazy pages)
   - `admin-web` Vite build: `1.44s` (`index-BP0uhfkm.js` `365.75 kB`)
   - `mobile-customer`: `tsc --noEmit` (0 errors), `3/3` runtime tests passed (`174ms`)
   - `mobile-shopkeeper`: `tsc --noEmit` (0 errors), `3/3` runtime tests passed (`159ms`)
   - `tests/native-android-smoke.mjs` on `emulator-5554`: Passed for both `com.khushikirana.customer` & `com.khushikirana.shopkeeper`.
4. **Security Audit (`npm audit --prefix backend --omit=dev`):**
   - `0` critical, `0` high vulnerabilities (`4` moderate transitive issues remaining in `qs`/`uuid`); `admin-web` `0` vulnerabilities.

---

## 5. Remaining External Blockers
1. **External Multimodal Vision AI Keys (`GEMINI_API_KEY` / `OPENAI_API_KEY`):** All OCR ran under `local_ocr_deterministic` / `tesseract_ocr_deterministic`; live LLM vision extraction requires API keys.
2. **Live Payment Gateway (`PAYMENT_MODE=live`) & TRAI DLT SMS OTP:** Live Razorpay merchant KYC keys & TRAI DLT credentials are not configured in dev; online payment runs in `PAYMENT_MODE=test`.
3. **Play Store Release Keystore / Apple Developer Signing:** Current APKs are signed with the Android RSA debug certificate (`CN=Android Debug`) for emulator/direct sideload testing; Google Play Console AAB & iOS IPA builds require dedicated release keystores & Apple provisioning profiles.
4. **Physical Smartphone Hardware & Human Village Field Testing:** Emulator testing verified both APKs cleanly; testing on low-cost physical Android hardware and observing real rural customers remains necessary before launch.

---

## 6. Contact Settings & Customer Address Management Update
- **Business Contact Details:** Updated DB defaults, seeder, and all customer/mobile UI fallbacks to `+91 9329341756` (`tel:+919329341756`, `https://wa.me/919329341756`), with zero remaining `9876543210` dummy numbers in frontend/mobile source.
- **Shopkeeper Store Settings:** Added full Store Settings editor in `admin-web` (Simple Mode tile + Advanced Settings tab) and `mobile-shopkeeper` syncing Shop Name, Owner Name, Contact/WhatsApp/Support numbers, full shop address, Google Maps URL, timings, weekly holiday, and pickup instructions live to customers without rebuilding APKs.
- **Customer Address Management:** Added Indian village/town-friendly multi-address CRUD (add, edit, delete, set default) with Home/Work/Shop/Other labels, optional House No. & Street, Village/Town, Mohalla/Colony, Landmark, Post Office, Tehsil, District, State, 6-digit PIN, GPS/manual location, and delivery instructions—mandatory only for Home Delivery, optional for Store Pickup.
- **Re-Verified Checks After Final Edits:**
  - `npm test --prefix backend`: **3/3 files, 26/26 tests passed** (`7.84s`).
  - `node tests/browser-e2e.mjs`: **17/17 Playwright assertions passed** (`0` console errors, `0` page errors, `0` failed requests, `0` broken images, `0` overflow `320-768px`).
  - `mobile-customer` & `mobile-shopkeeper`: `tsc --noEmit` (0 errors), `3/3` + `3/3` runtime tests passed, release APKs rebuilt (`59M` customer, `79M` shopkeeper) & verified on `emulator-5554` (`tests/native-android-smoke.mjs`).
  - Live `/downloads/khushi-kirana-customer.apk` (`200 OK`) & `/api/orders/store-config` verified on running LAN stack (`npm run dev:lan`).
