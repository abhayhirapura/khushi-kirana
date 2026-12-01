# Khushi Kirana — Verification & Automated Test Report

**Verification Date:** 2026-12-01  
**Git Branch:** `dev/production-upgrade` (`main` untouched)  
**LAN Backend URL:** `http://192.168.31.242:5001/api/v1`

---

## 1. Backend Unit, E2E Acceptance, Commercial Scenarios, Stress & Security Suite (`Vitest` + `Supertest` + MongoDB)
- **Command:** `npm test --prefix backend`
- **Result:** **6 Test Files Passed, 38/38 Tests Passed (`18.06s`)**
  - `tests/commercial_acceptance.test.js` (`6/6` grouped blocks covering all **18 Commercial Acceptance Scenarios**, `3099ms`)
  - `tests/acceptance.e2e.test.js` (`9/9`, `3175ms`)
  - `tests/stress_security_ai.test.js` (`7/7`, `3088ms`)
  - `tests/phase5_simulation_qa.test.js` (`3/3`, `3417ms`)
  - `tests/phase6_production_qa.test.js` (`3/3`, `1822ms`)
  - `tests/shared.unit.test.js` (`10/10`, `35ms`)

## 2. Playwright Chromium Real Browser E2E (`node tests/browser-e2e.mjs`)
- **Result:** **Exit 0 — 18/18 assertions passed** (`0` console errors, `0` page errors, `0` failed requests, `0` broken images, `0` horizontal overflow across `320, 360, 375, 390, 414, 768`px; customer load `1401ms`, products API `48ms`).

## 3. Autonomous Full Cross-App & Concurrency QA (`node tests/autonomous-full-qa.mjs`)
- **Result:** **Exit 0 — PASS (`0` failures)** across isolated stack, verifying APK download integrity, Customer OTP/Search/Wishlist/Cart/Address/AI, Shopkeeper CRUD/Concurrency `[201, 400]`/Cancel-Restore/Razorpay Test Verify+Refund/Delivery Toggle/Suppliers/GST Invoice Scan/POS/Khata Repay/P&L/Backup Export, SSE real-time events (`connected`, `store:config`, `product:updated`, `notification`, `order:new`), and live Lahar store preservation (`demo_preview`).

## 4. Web Production Builds, Mobile Typechecks & Dependency Audits
- `frontend` Vite build: **Passed (`1.84s`)**
- `admin-web` Vite build: **Passed (`1.93s`)**
- `mobile-customer`: `tsc --noEmit` (`0` errors), `3/3` runtime tests passed.
- `mobile-shopkeeper`: `tsc --noEmit` (`0` errors), `3/3` runtime tests passed.
- `npm audit` snapshot: `backend` (4 moderate, 0 high/critical), `frontend` (3 moderate, 1 high `vite`, 0 critical), `admin-web` (1 moderate, 1 high `vite`, 0 critical).

## 5. Native Android LAN Build, Bundle & Emulator Verification (`Medium_Phone_API_36.1`, `adbReverseActive: false`)
- **Customer APK:** `artifacts/apk/khushi-kirana-customer.apk` (`66,130,297` bytes, SHA-256 `ecb217978e8a548a5361cfd75221028640a085f541f9fdd09427a3289eeb5e7c`).
- **Shopkeeper APK (Private):** `artifacts/apk/khushi-kirana-shopkeeper.apk` (`87,121,891` bytes, SHA-256 `1442d5911e90b467d20f4fb52b6b0250646e7e45d3cd4a5e98f60e34991c005a`).
- **Native Smoke Verification (`node tests/native-android-smoke.mjs`):** **PASS** (`adbReverseActive: false`, HTTP APK download SHA-256 match verified, 6 emulator screenshots saved in `artifacts/qa-screenshots/`).

See [`COMMERCIAL_ACCEPTANCE_TEST_REPORT.md`](file:///Users/arjunsinghrajawat/Desktop/khushi/COMMERCIAL_ACCEPTANCE_TEST_REPORT.md) for scenario-by-scenario breakdown.
