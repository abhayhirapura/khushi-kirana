# Khushi Kirana — Feature Checklist

Status Legend: `Not started` | `In progress` | `Implemented` | `Tested` | `Blocked` | `Production verified`

| ID | Feature Area | Status | Notes / Verification |
|---|---|---|---|
| F01 | Repo audit & clean dev branch | Tested | On `dev/production-upgrade` |
| F02 | Non-negotiable prohibited product filter (UI/API/DB/AI/Import) | Tested | Verified in `shared.unit.test.js`, `acceptance.e2e.test.js`, and seeder |
| F03 | Allowed kirana catalog (550+ valid variants, `catalogSource='seed'`) | Tested | 166 products (763 variants) seeded & validated against DB policy |
| F04 | Multilingual i18n (`hi`, `en`, `hi-Latn`, `gu`) + fuzzy search | Tested | Dictionaries + transliteration + typo expansion tested |
| F05 | Customer Mobile+OTP Auth, Guest browsing/checkout, Addresses | Tested | OTP request/verify + village/mohalla/landmark addresses |
| F06 | Private Admin Auth, RBAC, 2FA, Lockout, Audit Logs | Tested | Separate `admin-web/`, TOTP 2FA + customer 403 block verified |
| F07 | Pickup-First Click & Collect + QR/OTP + Packing Checklist | Tested | Full pickup lifecycle tested end-to-end |
| F08 | Shopkeeper-Controlled Optional Home Delivery | Tested | Instant toggle + existing delivery order preservation verified |
| F09 | Razorpay Payments, Signatures, Webhooks, Refunds, Test/Live Mode | Tested | Test mode HMAC & webhook idempotency & partial refund tested; Live mode requires merchant keys |
| F10 | Loose Grocery Base-Unit Shared Inventory + FIFO/FEFO + Concurrency | Tested | 5-concurrent-order race test passed (no overselling) |
| F11 | Universal AI Invoice & Kachha Bill Scanner + Exception Queue | Tested | Duplicate block, unreadable flagging, ITC separation, rollback tested |
| F12 | Voice / No-Invoice Purchase Entry | Tested | Voice Hindi command parsing tested |
| F13 | Automated Pricing Engine + MRP/Margin/Rollbacks + Customer Price Privacy | Tested | Markup/margin/MRP cap/rollback & DTO stripping verified |
| F14 | Physical Store POS Billing + Offline Queue + Thermal Receipt | Tested | POS sales deduct shared online stock; offline queue implemented |
| F15 | Digital Khata (Append-only ledger, approved customers only) | Tested | Unauthorized 403 block, credit purchase & repayment tested |
| F16 | Supplier & Purchase Management | Tested | Models, CRUD, purchase orders, supplier payments & invoice linking verified |
| F17 | Accounting & Business Analytics (P&L, Expenses, Exports) | Tested | Deterministic P&L, expenses, CSV & JSON backup export + browser E2E tested |
| F18 | AI Shopping Assistant & Private Shopkeeper Business Assistant | Tested | Grounded DB matching, handwritten list scan & prompt-injection isolation verified |
| F19 | AI Auto-Pilot Mode & Configurable Automation | Tested | Individual toggles in `StoreSettings` & `admin-web` verified |
| F20 | Customer Web App Redesign (Accessible, Village-Friendly, Offline Cart) | Tested | Production build + Playwright Chromium E2E across 320px-desktop viewports |
| F21 | Private Shopkeeper Web App (Simple & Advanced Modes) | Tested | Production build + Playwright Chromium E2E Simple & Advanced modes verified |
| F22 | React Native Expo Customer & Shopkeeper Apps | Tested (Emulator + Release APKs + Signing Hooks) | Customer (`59 MB`) & Shopkeeper (`79 MB`) APKs built via Gradle + OpenJDK 17, optional gitignored `keystore.properties` release signing hooks added, verified `apksigner` v2 & launched on `emulator-5554`; physical USB handset & Play Store AAB signing require hardware/keystore |
| F23 | Automated Test Suite | Tested | 29/29 Vitest (incl. isolated Phase 5 business-day simulation, backup/restore & pixel OCR) + 18/18 Playwright Chromium E2E + 6/6 mobile runtime tests + emulator smoke test passing |
| F24 | DevOps, OpenAPI Docs, CI/CD, Security & Media Compression | Tested | `.github/workflows/ci.yml`, `docker-compose.yml`, OpenAPI `/api/docs`, SSE real-time sync, Sharp WebP upload, `backend/.env.production.example` & `validateProductionConfig` fail-safe verified |
| F25 | First-Time Shopkeeper Setup Wizard & Verified Inventory Transition | Tested | 5-step Setup Wizard (`admin-web`), readiness score endpoint `/api/admin/business-readiness`, `verified_live` catalog mode (`StoreSettings` + `Product.isVerifiedRealInventory`) verified |
| F26 | DB-Driven Contact (`+91 9329341756`) & Village/GPS Customer Addresses | Tested | Replaced all dummy `9876543210` numbers, synced live Store Settings, full village/mohalla/landmark/tehsil/PIN/GPS address CRUD verified across Web & Android |
| F27 | Phase 6 Production Architecture, Persistence, Signing & Pilot Guides | Tested | Cloudinary signed upload + disk fallback, `render.yaml`, `admin-web/netlify.toml`, `seeder.js` prod guard, masked prod 500s, strict HTTPS Android manifest placeholder (`-PprodRelease=true`), `32/32` backend QA + `PHASE_6_REPORT.md` + `PILOT_TESTING_GUIDE_HI.md` + `INTEGRATIONS_GUIDE.md` |
