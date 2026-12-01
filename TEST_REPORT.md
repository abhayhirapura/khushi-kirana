# Khushi Kirana — Phase 2 Verification & Automated Test Report

**Verification Date:** 2026-12-01  
**Git Branch:** `dev/production-upgrade` (`main` untouched)

---

## 1. Backend Unit, E2E Acceptance, Pricing Stress & Security Suite (`Vitest` + `Supertest` + MongoDB 7.0)
- **Command:** `npm test --prefix backend`
- **Result:** **3 Test Files Passed, 23/23 Tests Passed** (`6.83s`)
  1. `tests/shared.unit.test.js` (`10/10` passed):
     - Prohibited category/product blocking across English, Hindi, and Gujarati (including plurals & strict kirana phrase exceptions).
     - Multilingual search expansion (`hi`, `en`, `hi-Latn`, `gu`, 1-edit typos).
     - 4-language UI dictionary completeness.
     - Markup vs gross margin math, MRP ceiling, tax-inclusive vs exclusive GST (no double-taxing).
     - Base-unit conversions (`g`, `ml`, `unit`) & pickup/delivery state machine transitions.
     - RFC 6238 TOTP 2FA secret generation & code verification.
     - Voice purchase command & kachha bill parsing with unreadable line flagging.
  2. `tests/acceptance.e2e.test.js` (`9/9` grouped E2E tests against live MongoDB `khushi_test`):
     - Owner bootstrap, Mobile OTP login/registration, strict `403` admin isolation.
     - Auto-categorization (`Kali Much Basmati Rice`, `Lux Bath Soap`) & prohibited rejections (`Apples`, `Milk`, `Ghee`, `Bread`, `Mutton`).
     - Kachha bill scan, unreadable review flags, duplicate invoice `409` block, automated pricing, customer price privacy (`purchaseCostPaise` stripped), and invoice rollback.
     - Shared loose base-unit deduction (`2 × 250g = 500g`), pickup order, Razorpay test-mode cryptographic signature verification, bad signature rejection, packing checklist, pickup OTP handover, IDOR `403`, historical order price immutability.
     - Shopkeeper delivery ON/OFF toggle & existing accepted delivery order preservation.
     - Webhook HMAC-SHA256 verification & idempotency (`duplicate: true` on replay), cancellation stock restoration, partial refund.
     - POS sales updating online stock, unauthorized Khata `403` block, append-only Khata ledger repayment.
     - Concurrent order race-condition test (5 simultaneous orders for 3 units → 3 succeed, 2 rejected, stock = 0).
     - Audit logs, backup export, grounded AI shopping & business assistants, and 2FA login enforcement.
  3. `tests/stress_security_ai.test.js` (`4/4` passed):
     - Full audit of all **763 seeded variants** (unique SKUs, valid self-hosted `/images/*.svg`, zero duplicates, zero prohibited items).
     - Hindi Devanagari (`०-९`), Gujarati (`૦-૯`), multi-page, blurry/unreadable, GST vs non-GST, Excel `.xlsx` parsing, and prompt-injection isolation.
     - **1,040-variant pricing & pagination stress test**: 50 automated repricings completed in `< 1.5s`; `priceLocked` respected; customer API `page=1&limit=24` responded `< 1s` without leaking `purchaseCostPaise`.
     - OTP brute-force lockout (`429` after 5 wrong tries), NoSQL object injection rejection (`400`, no 500 crash), partial fulfilment proposal/approval with stock restoration, and downloadable invoice endpoint.

---

## 2. Real Headless Browser E2E & Responsive Viewport Suite (`Playwright Chromium`)
- **Command:** `node tests/browser-e2e.mjs` (against live Express API + MongoDB `khushi_browser_e2e` + Vite `frontend` + Vite `admin-web`)
- **Result:** **Exited with code 0 — All 11 E2E assertions passed**
  - **Console Errors:** `0`
  - **Uncaught Page Errors:** `0`
  - **5xx Network Failures:** `0`
  - **Broken Images (`naturalWidth === 0`):** `0`
  - **Mobile & Tablet Viewports Checked (`scrollWidth <= innerWidth`):**
    - `320px`: PASS (no horizontal overflow)
    - `360px`: PASS (no horizontal overflow)
    - `375px`: PASS (no horizontal overflow)
    - `390px`: PASS (no horizontal overflow)
    - `414px`: PASS (no horizontal overflow)
    - `768px`: PASS (no horizontal overflow)
  - **End-to-End Browser Flow Verified:**
    - Customer storefront has zero admin links.
    - Language switcher (`hi` -> `en` -> `gu` -> `hi`) and `Large Text` (`18px`) accessibility toggle verified.
    - Customer login -> search `kali much` -> Product Detail (`Kali Much Basmati Rice`) -> Add to Basket -> Cart -> Checkout -> Pickup + Test-Mode Online Payment Verification -> Order Tracking showing Pickup OTP (`910602`) & QR token.
    - Private Shopkeeper Portal login -> Order Packing Checklist -> Bag # -> `Mark Ready for Pickup` -> Pickup OTP verification handover -> POS counter sale (`KHUSHI KIRANA RECEIPT`) -> Universal Invoice Scanner -> Customer reload confirms `completed`.
  - **Captured Screenshots (`artifacts/screenshots/`):**
    - `customer-home-desktop.png`, `customer-home-360px.png`, `customer-checkout.png`, `customer-order-otp.png`, `admin-orders-simple.png`, `admin-pos.png`, `admin-scanner.png`.

---

## 3. Production Web Builds & React Native TypeScript Checks
- `npm run build --prefix frontend`: **Passed** (`1.31s`, `dist/assets/index-bU9eRXMl.js` `382.87 kB`)
- `npm run build --prefix admin-web`: **Passed** (`1.30s`, `dist/assets/index-BZyRsxzP.js` `353.80 kB`)
- `npm run typecheck --prefix mobile-customer` (`tsc --noEmit`): **Passed (0 errors)**
- `npm run typecheck --prefix mobile-shopkeeper` (`tsc --noEmit`): **Passed (0 errors)**
- Seed script (`node backend/src/seeder.js --with-demo-accounts`): **Seeded 4 categories, 166 kirana products (763 variants)**.

---

## 4. Remaining External Blockers (Honest Disclosure)
1. **Android APK/AAB & iOS IPA Native Binaries**: Android SDK files exist at `/Users/arjunsinghrajawat/Library/Android/sdk`, but **no Java JDK (`java -version` fails with missing JVM)** and **no `eas` CLI login / Apple Developer / Play Store signing keys** are present in this environment. TypeScript checks and dependencies (`897` / `895` packages) are verified; native compilation requires JDK 17+ or `eas build`.
2. **Live Razorpay Transactions**: `PAYMENT_MODE=test` HMAC-SHA256 verification and webhooks are verified; switching to `PAYMENT_MODE=live` requires live merchant KYC keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`).
3. **External Multimodal LLM / Vision API**: `aiProviderAdapter.js` implements Gemini & OpenAI multimodal calls, verified in `local_ocr_deterministic` mode because `GEMINI_API_KEY` / `OPENAI_API_KEY` are not configured locally.
4. **Live SMS/WhatsApp DLT OTP Delivery**: Requires DLT-registered Indian SMS/WhatsApp provider credentials in production.
