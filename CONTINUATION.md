# Khushi Kirana — Continuation Log

## Phase 5 Verified Completion State (`dev/production-upgrade`, commit pending right after smoke check)
- Implemented & verified all feasible Phase 5 requirements on `dev/production-upgrade` (`main` untouched):
  - **First-Time Shopkeeper Setup Wizard & Business Readiness (`GET /api/admin/business-readiness`):** Guided 5-step wizard in [`admin-web/src/components/SetupWizardPanel.jsx`](admin-web/src/components/SetupWizardPanel.jsx) + readiness card in [`mobile-shopkeeper/src/screens/BusinessKhataScreen.tsx`](mobile-shopkeeper/src/screens/BusinessKhataScreen.tsx), supporting partial save & resume, real shop contact/address/Google Maps/hours, delivery area PINs/charges, GST/receipt preferences, payment flags, pricing rule setup, staff accounts, and readiness score.
  - **Verified Real Inventory Transition (`POST /api/admin/catalog/transition-live`, `POST /api/admin/products/:id/verify-real`):** Added `inventoryMode: 'demo_preview' | 'verified_live'` on `StoreSettings`, `isVerifiedRealInventory` & wholesale tier (`wholesalePricePaise`, `wholesaleMinQty`) on `Product`, and customer storefront filtering excluding unverified sample items when live.
  - **Weighted-Average Cost, Wholesale Pricing & Business Simulation:** Verified `addPurchaseStock` + `useWeightedAverage` repricing, wholesale tier order checkout, Razorpay test HMAC verify/refund, COD cancellation stock restoration, POS, Digital Khata, damage adjustment, Expenses, and exact P&L reconciliation in [`backend/tests/phase5_simulation_qa.test.js`](backend/tests/phase5_simulation_qa.test.js).
  - **Backup Export & Isolated DB Restoration:** Built [`backend/src/services/backupService.js`](backend/src/services/backupService.js) + `POST /api/admin/backup/restore` and verified snapshot export -> wipe -> full count-exact restoration in isolated DB `khushi_phase5_sim`.
  - **OTP SMS Adapter, Production Config Fail-Safe & Release Keystore Signing:** Built [`backend/src/services/smsProviderAdapter.js`](backend/src/services/smsProviderAdapter.js), `validateProductionConfig` + [`backend/.env.production.example`](backend/.env.production.example), gitignored `keystore.properties` hooks in both Android `build.gradle` files, [`BUSINESS_SETUP_GUIDE.md`](BUSINESS_SETUP_GUIDE.md), [`PRODUCTION_LAUNCH_CHECKLIST.md`](PRODUCTION_LAUNCH_CHECKLIST.md), and [`PHASE_5_REPORT.md`](PHASE_5_REPORT.md).
- Latest Re-Verified Test Results:
  - `npm test --prefix backend`: **4/4 files, 29/29 tests passed (`10.39s`)**
  - `node tests/browser-e2e.mjs`: **18/18 Playwright Chromium assertions passed** (`0` console/page/network errors, `0` overflow)
  - `npm run build --prefix frontend` (`1.54s`) & `npm run build --prefix admin-web` (`1.46s`)
  - `mobile-customer` & `mobile-shopkeeper`: `tsc --noEmit` (0 errors), `3/3` + `3/3` runtime tests, release APKs (`59M` customer, `79M` shopkeeper) verified on `emulator-5554`.

## External Credentials / Hardware Remaining For Public Go-Live
1. Razorpay Live/Sandbox merchant keys & webhook secret (keep `PAYMENT_MODE=test` until owner authorizes live activation).
2. TRAI DLT entity/template + `MSG91` or `Twilio` API keys for real SMS OTP delivery in `production`.
3. Optional `GEMINI_API_KEY` / `OPENAI_API_KEY` for external multimodal handwriting OCR (`local_ocr_deterministic` runs free offline).
4. Physical USB Android handset & human village customer pilot + offline release keystore generation (`keystore.properties`).

## Exact Local Run Commands
```bash
MONGODB_URI=mongodb://127.0.0.1:27017/khushi_phase4_demo node backend/src/seeder.js --with-demo-accounts
MONGODB_URI=mongodb://127.0.0.1:27017/khushi_phase4_demo npm run dev:lan
npm test --prefix backend
node tests/browser-e2e.mjs
node tests/native-android-smoke.mjs
```
