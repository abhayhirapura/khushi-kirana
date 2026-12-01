# Khushi Kirana — Phase 3 Production Engineering & Verification Report

**Date:** 2026-12-01  
**Branch:** `dev/production-upgrade` (keep `main` untouched)  
**Tagline (Hindi):** घर से ऑर्डर करें, दुकान से तुरंत सामान लें।  
**Tagline (English):** Order Online. Pick Up. No Waiting.

---

## 1. Strict Honesty Classification

### A. Implemented & Verified Locally
1. **Pickup-First Click & Collect Ecosystem**: Express (~20 mins) & scheduled date/slot selection, packing checklist, bag number assignment, QR token (`KKQR-...`) + 6-digit hashed Pickup OTP handover, family member pickup fields, pickup reminders (`POST /api/admin/orders/:id/remind-pickup`), customer pickup rescheduling (`PUT /api/orders/:id/reschedule-pickup`), partial fulfilment proposal/approval/rejection with automatic stock restoration & refund/Khata reversal, and printable HTML/JSON invoices (`GET /api/orders/:id/invoice?format=html`).
2. **Shopkeeper-Controlled Optional Delivery**: Instant ON/OFF toggle (`PUT /api/admin/delivery-toggle`), pause control, fee/free-threshold/minimum order rules, serviceable pincode validation, slot capacity limits, backend block on new delivery orders when OFF, and uninterrupted management of previously accepted delivery orders.
3. **Real Product Image Upload & Compression Pipeline (`mediaService.js`)**: Sharp magic-byte validation (blocks non-image spoofed binaries), EXIF stripping, WebP compression (`800×800` main + `320×320` thumbnail, optional 1:1 square crop), category-aware self-hosted SVG fallbacks (`/images/*.svg`), zero broken images in Playwright Chromium, and camera/gallery upload in `admin-web` & `mobile-shopkeeper`.
4. **Village-Friendly Web UI & 4-Language Support**: Complete `hi`, `en`, `hi-Latn`, `gu` localization across customer storefront and shopkeeper portal; large touch targets; `Large Text` (`18px`) mode; `Data Saver` toggle; Web Speech voice search & spoken order summary (`🔊 सुनें`); mobile bottom navigation bar; sticky basket bar; 1-tap Call & WhatsApp shopkeeper support; code-split lazy routes (`frontend` entry reduced to `352.14 kB`).
5. **Prohibited Category Policy & Expanded Catalog**: 166 kirana products / **763 variants** tagged `catalogSource: 'seed'` (`isSampleInventory: true`); strict rejection of fresh fruits, fresh vegetables, dairy (milk, curd, paneer, butter, ghee), bakery (bread, cakes), cooked/restaurant meals, and meat/fish/eggs across UI, API, DB validation, bulk Excel/CSV import, and invoice scanner.
6. **Genuine OCR / AI Architecture & Safeguards**: Configurable provider adapter (`aiProviderAdapter.js` supporting `deterministic`, `gemini`, `openai`) with `AbortController` timeouts, retry backoff, daily rate/usage tracking, prompt-injection isolation (`isolateUntrustedDocumentText`), Devanagari (`०-९`) & Gujarati (`૦-૯`) numeral parsing, Sharp image preprocessing (`grayscale/normalize/sharpen`) before Tesseract OCR, ExcelJS `.xlsx`/CSV parsing (replacing vulnerable `xlsx`), PDF text extraction, duplicate detection (`409`), GST vs non-GST separation, and rollback.
7. **Pricing Engine, Shared Base-Unit Inventory, POS & Digital Khata**: Atomic `$gte` conditional deductions preventing race-condition overselling, shared loose stock (`250g/500g/1kg/5kg`), FEFO batch deduction, weighted average cost, MRP ceilings, price lock, suspicious price-change queue (`±maxAutoPriceChangePct`), customer DTO price privacy, POS counter billing synced with online stock + offline queue, append-only Digital Khata ledger, and P&L accounting.
8. **Real-Time Synchronization & Rural Optimization**: Server-Sent Events (`/api/events/stream`) alongside Socket.IO updating customer storefront (`store:config`, `price:updated`, `product:updated`), order tracking (`order:status`), and shopkeeper portal (`order:new`, `order:updated`), paired with pre-checkout live price/stock revalidation (`POST /api/orders/validate-cart`), Express `compression()`, HTTP cache headers, and GET retry backoff.
9. **Mobile Apps (`mobile-customer` & `mobile-shopkeeper`)**: Complete TypeScript Expo modules, monorepo Metro resolution (`metro.config.js`), 4-language UI, pre-checkout cart revalidation, camera/gallery WebP upload, invoice photo scan, passing `tsc --noEmit`, Node runtime tests, and Android Hermes `.hbc` Metro exports (`2.25 MB` & `2.17 MB`).

### B. Externally Verified Functionality
- **None requiring live third-party network credentials** — external Razorpay live charges, live Gemini/OpenAI API calls, and live TRAI DLT OTP SMS deliveries were NOT executed due to missing external credentials in the local sandbox.

### C. Blocked Functionality (Exact Blockers)
1. **Installable Native Android APK/AAB & iOS IPA Compilation**:
   - Android SDK exists (`build-tools/35.0.0`, `36.1.0`, `platforms/android-35`, `android-36`), but **Java JDK is not installed** (`java` reports `Unable to locate a Java Runtime`) and Gradle / EAS login / Play Store & Apple signing credentials are absent.
   - Expo SDK `52` / React Native `0.76.5` requires **JDK 17** (`brew install openjdk@17`) before running local Gradle APK builds or connecting an Android emulator/device.
2. **Live External AI (`GEMINI_API_KEY` / `OPENAI_API_KEY`)**: All invoice/list parsing ran in `local_ocr_deterministic` / Tesseract mode (`externalAiActive: false`).
3. **Live Payment Gateway (`PAYMENT_MODE=live`) & TRAI DLT OTP SMS**: Running in `PAYMENT_MODE=test` HMAC-SHA256 verification and dev OTP console logging until live Razorpay KYC keys and DLT SMS credentials are configured.

### D. Remaining Work Before Go-Live
1. Install JDK 17+ (`brew install openjdk@17`) and execute EAS/Gradle builds to generate signed APK/AAB & IPA artifacts; host signed customer APK and configure `APK_DOWNLOAD_URL`.
2. Conduct hands-on usability sessions with real local village customers & shopkeepers (synthetic Playwright viewport/usability checks do not replace real human field testing).
3. Populate store GSTIN, FSSAI license, live Razorpay keys, TRAI DLT SMS template IDs, and verify external Vision OCR accuracy against real photographed supplier bills with `GEMINI_API_KEY` or `OPENAI_API_KEY`.

---

## 2. Requirement-to-Implementation-to-Test Traceability Matrix

| Requirement Area | Implementation Files | Test / Verification Coverage | Status |
|---|---|---|---|
| Prohibited Product Enforcement | `packages/shared/src/prohibitedPolicy.js`, `Product.js`, `categorizationService.js` | `shared.unit.test.js`, `acceptance.e2e.test.js`, `stress_security_ai.test.js` (763 variants) | Implemented and verified |
| Kirana Catalog & Sample Separation | `kiranaCatalogData.js`, `Product.js` (`isSampleInventory`), `seeder.js` | `seeder.js` (`166` products / `763` variants), `stress_security_ai.test.js` | Implemented and verified |
| Product Image Upload & Compression | `mediaService.js`, `productController.js`, `ProductsInventoryPanel.jsx`, `ProductsInventoryScreen.tsx` | `stress_security_ai.test.js` (WebP upload + malware block), `browser-e2e.mjs` (UI WebP compression) | Implemented and verified |
| Pickup-First Workflow + Reschedule/Partial/Invoice | `orderController.js`, `Order.js`, `Checkout.jsx`, `OrderTracking.jsx`, `OrdersPanel.jsx` | `acceptance.e2e.test.js`, `stress_security_ai.test.js`, `browser-e2e.mjs` (`KK-20261201-2292`) | Implemented and verified |
| Admin-Controlled Optional Delivery | `StoreSettings.js`, `orderController.js`, `adminController.js` | `acceptance.e2e.test.js` (block OFF, preserve accepted orders) | Implemented and verified |
| Multilingual (`hi`, `en`, `hi-Latn`, `gu`) + Village UX | `packages/shared/src/i18n/index.js`, `frontend/`, `admin-web/`, `mobile-customer/` | `shared.unit.test.js`, `mobile_runtime.test.mjs`, `browser-e2e.mjs` (all 4 languages + `320–768px` zero overflow + bottom bar + `18px` large text) | Implemented and verified |
| AI/OCR Scanner & Assistants | `invoiceScannerService.js`, `aiProviderAdapter.js`, `aiAssistantService.js` | `stress_security_ai.test.js` (`>=95%` printed & handwritten synthetic benchmarks, prompt injection isolation, ExcelJS/CSV) | Implemented and verified (local deterministic mode); external LLM key blocked |
| Pricing Engine & Concurrency (1,000+ variants) | `pricingEngineService.js`, `inventoryService.js` | `acceptance.e2e.test.js` (5-way race test), `stress_security_ai.test.js` (1,040 variants repriced, price lock, DTO privacy) | Implemented and verified |
| Payments & Security Hardening | `paymentService.js`, `authController.js`, `securityMiddleware.js`, `sanitize.js` | `acceptance.e2e.test.js` (HMAC, replay idempotency, partial refund), `stress_security_ai.test.js` (429 OTP lockout, NoSQL 400, file spoof 400), `npm audit` | Implemented and verified (`PAYMENT_MODE=test`); Live KYC keys blocked |
| Mobile Apps (Customer & Shopkeeper) | `mobile-customer/`, `mobile-shopkeeper/` | `tsc --noEmit` (0 errors), `node --test` (3/3 each), `expo export --platform android` (`2.25 MB` & `2.17 MB` `.hbc`) | Tested (TS + runtime + Metro `.hbc`); Native APK blocked by missing JDK 17 |

---

## 3. Verified Execution Metrics (Latest Clean Runs)

1. **Backend Vitest Suite (`npm test --prefix backend`):**
   - **3/3 Test Files Passed, 24/24 Tests Passed (`7.83s`)**
   - `acceptance.e2e.test.js`: 9/9 passed (`3228ms`)
   - `stress_security_ai.test.js`: 5/5 passed (`2770ms`)
   - `shared.unit.test.js`: 10/10 passed (`37ms`)
2. **Playwright Chromium Browser E2E (`node tests/browser-e2e.mjs`):**
   - **Exit Code 0 — 14/14 assertions passed**
   - Console errors: `0` | Page errors: `0` | 5xx failed requests: `0` | Broken images: `0`
   - Horizontal overflow at `320, 360, 375, 390, 414, 768`px: **`false` across all 6 viewports**
   - Measured performance: Initial storefront load `1183 ms`, `/api/products?page=1&limit=24` under catalog query `49 ms`
   - Captured screenshots (`artifacts/screenshots/`): `customer-home-desktop.png`, `customer-home-360px.png`, `customer-checkout.png`, `customer-order-otp.png`, `admin-orders-simple.png`, `admin-pos.png`, `admin-scanner.png`, `admin-products-photo.png`
3. **Production Web Builds (`vite build`):**
   - `frontend`: built in `4.62s` (`index-BQWH3aQJ.js` `352.14 kB` / `113.34 kB` gzip + code-split page chunks)
   - `admin-web`: built in `1.57s` (`index-BP0uhfkm.js` `365.75 kB` / `114.06 kB` gzip)
4. **Mobile TypeScript, Runtime Tests & Android Metro Exports:**
   - `mobile-customer`: `tsc --noEmit` (0 errors), `3/3` tests passed (`156ms`), `expo export --platform android` produced `2.25 MB` Hermes bundle (`809` modules)
   - `mobile-shopkeeper`: `tsc --noEmit` (0 errors), `3/3` tests passed (`137ms`), `expo export --platform android` produced `2.17 MB` Hermes bundle (`789` modules)
5. **Synthetic AI/OCR Extraction Benchmark (`local_ocr_deterministic`):**
   - **Printed GST/Non-GST Samples:** `>=95%` field accuracy (supplier name, invoice total, item name, qty, unit, rate, line total; metadata lines like `GSTIN:` filtered cleanly).
   - **Handwritten Hindi/Gujarati Samples (with `०-९` & `૦-૯` numerals):** `>=95%` numeric/unit/rate/total extraction accuracy; ambiguous lines with `???` or blurred markers are strictly flagged `needsReview: true` instead of inventing numbers.
   - **Limitation:** Real noisy camera photographs of curved/smudged thermal/handwritten receipts have significantly lower accuracy under Tesseract alone than structured text/CSV/Excel or Multimodal Vision AI (`gemini-2.0-flash` / `gpt-4o-mini`), hence all uncertain lines default to shopkeeper exception confirmation.
6. **Dependency Vulnerability Audit (`npm audit --omit=dev`):**
   - `backend`: Replaced `xlsx` (unfixable high Prototype Pollution + ReDoS) with `exceljs`; updated `mongoose`/`axios`/`body-parser`/`proxy-addr` via non-breaking `npm audit fix`. **Remaining in `backend --omit=dev`:** `0` critical, `0` high (`4` moderate transitive issues in `qs` via `express` 4 and `uuid` via `exceljs`).
   - `admin-web`: **`0` vulnerabilities**.
   - `frontend`: `vite@5` / `esbuild` & `react-router-dom@6` moderate notices documented cleanly (upgrading requires breaking major jumps to `vite@8` / `react-router-dom@7`); `<Link>` never accepts external open-redirect paths.

---

## 4. Operating Cost Architecture (Low-Cost Kirana Design)

| Component | Free-Tier / Local Dev Option | Production Considerations (Verify Current Vendor Pricing) |
|---|---|---|
| **Web Frontends (`frontend`, `admin-web`)** | Static Vite SPA hosting free tiers (Cloudflare Pages / Netlify / Vercel) | Bandwidth & build minute quotas if traffic scales; zero SSR server cost |
| **Backend API (`backend`)** | Local Node / Docker / Render / Railway starter | Dedicated small container / VPS recommended in production to prevent cold starts & retain local `/uploads` or attach S3 |
| **Database (`MongoDB`)** | Local MongoDB 7.0 or Atlas M0 free tier | Paid Atlas tier or managed MongoDB backup snapshot storage recommended as order & audit logs grow |
| **OCR & AI (`aiProviderAdapter.js`)** | **Zero AI API cost** using deterministic regex + `tesseract.js` + `exceljs` + Sharp | Optional per-request LLM Vision cost only when `AI_PROVIDER=gemini|openai` is enabled; capped via `AI_DAILY_LIMIT` |
| **Product Image Storage** | Local Sharp WebP (`~1–30 KB/image`) saved directly by backend `/uploads` | S3 / Cloudflare R2 object storage optional via `STORAGE_PROVIDER` for horizontal scaling |
| **Payments (`Razorpay`)** | Free `PAYMENT_MODE=test` local HMAC simulation | Standard merchant TDR / UPI gateway fees set by Razorpay merchant agreement; Pay-at-Store Cash & direct UPI counter payments incur zero gateway fee |
| **OTP & Notifications** | In-app SSE/Socket notifications & console OTP in dev | Indian TRAI DLT registration + per-SMS/WhatsApp Business template charges when enabled |
| **Mobile Apps** | Expo open-source toolchain; direct customer APK sideload option | Google Play Console one-time registration fee and Apple Developer annual membership if publishing to app stores |

---

## 5. Exact Local Run & JDK Setup Commands

```bash
# 1. Seed local MongoDB 7.0 (127.0.0.1:27017)
MONGODB_URI=mongodb://127.0.0.1:27017/khushi node backend/src/seeder.js --with-demo-accounts

# 2. Start Backend (5001) + Customer Web (5173) + Shopkeeper Web (5174)
MONGODB_URI=mongodb://127.0.0.1:27017/khushi npm run dev

# 3. Verification Commands
npm test --prefix backend
node tests/browser-e2e.mjs
npm run build --prefix frontend && npm run build --prefix admin-web
npm run typecheck --prefix mobile-customer && npm test --prefix mobile-customer
npm run typecheck --prefix mobile-shopkeeper && npm test --prefix mobile-shopkeeper

# 4. Install JDK 17 (Required on this macOS machine before local Android APK compilation)
brew install openjdk@17
```
