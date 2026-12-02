# Khushi Kirana — Commercial Acceptance Test Report (18 Scenarios + Full Cross-Platform QA)

**Test Date:** 2026-12-01  
**Branch:** `dev/production-upgrade` (`main` untouched)  
**Verified Store Profile:** Khushi Kirana • Anil Singh (Annu Heerapura) • `+91 9329341756` • Lahar, Bhind, Madhya Pradesh (`477445`) • Inventory Mode: `demo_preview`

---

## 1. Automated Verification Summary (Executed Post-Final Code Edits)

| Suite | Scope | Exact Result |
| :--- | :--- | :--- |
| **`npm test --prefix backend`** | Backend Unit + E2E + Stress + Simulation + Production Guardrails + 18 Commercial Scenarios + 18-Collection Encrypted Backup Wipe/Restore + Free TOTP Recovery | **PASS — 6/6 files, 38/38 tests (`19.22s`)** |
| **`node tests/browser-e2e.mjs`** | Playwright Chromium end-to-end customer & shopkeeper flows (`320px–768px`, 4 languages, images, console/network errors) | **PASS — 18/18 assertions**, `0` console/page/network/image errors, `0` horizontal overflow, load `2255ms`, API `56ms` |
| **`node tests/autonomous-full-qa.mjs`** | Isolated full cross-app stack + HTTP APK download SHA-256 + SSE + stock race concurrency + Lahar DB preservation | **PASS — 0 failures** (`connected`, `store:config`, `product:updated`, `notification`, `order:new` observed) |
| **`npm run build --prefix frontend`** | Customer Web production Vite 7.3.8 bundle | **PASS (`1.66s`)** |
| **`npm run build --prefix admin-web`** | Shopkeeper Portal production Vite 7.3.8 bundle | **PASS (`1.52s`)** |
| **`npx tsc --noEmit`** (`mobile-customer` & `mobile-shopkeeper`) | TypeScript compilation across both React Native apps | **PASS — 0 errors** |
| **`npm test`** (`mobile-customer` & `mobile-shopkeeper`) | Shared mobile runtime logic tests | **PASS — 3/3 & 3/3 passed** |
| **Android Signing Guard & LAN Release APKs** | Fail-closed `-PprodRelease=true` keystore check (`PROD_SIGNING_GUARD_VERIFIED`) + LAN APKs (`192.168.31.242:5001/api/v1`) | **PASS — Customer APK `66,131,573` bytes; Shopkeeper APK `87,121,891` bytes** |
| **`node tests/native-android-smoke.mjs`** | Real Android Emulator (`Medium_Phone_API_36.1`) with `adbReverseActive: false`, HTTP APK download SHA-256 & UIAutomator tests | **PASS — 6 emulator screenshots saved** (`70d6d961...` SHA-256 verified) |

---

## 2. Verification Matrix Across All 18 Commercial Acceptance Scenarios (`backend/tests/commercial_acceptance.test.js`)

| Scenario | Test Coverage & Verified Assertion | Status |
| :--- | :--- | :--- |
| **S1. Store Config Exposure** | `/api/v1/orders/store-config` returns verified Lahar store config (`477445`, `deliveryConfig.enabled: false`) with zero fabricated GSTIN/GPS/VPA. | **PASS** (`tests/commercial_acceptance.test.js`) |
| **S2. Owner-Only Payment Settings RBAC** | `cashier` blocked (`403`) on `PUT /api/v1/admin/payment-settings`; `owner` saves `directUpiEnabled: true`, `merchantUpiId: '9329341756@ybl'` cleanly. | **PASS** |
| **S3. Direct Merchant UPI Deep-Link** | Creating `upi_direct` order returns `paymentStatus: 'pending'` and order-specific `upi://pay?...&am=...` URI. | **PASS** |
| **S4. UTR Submit Keeps Order Pending** | `POST /api/v1/orders/:id/upi-reference` updates `verificationStatus: 'submitted'` while keeping `paymentStatus` strictly `'pending'`. | **PASS** |
| **S5. Bank-Verified Shopkeeper UPI Confirm** | `POST /api/v1/admin/orders/:id/confirm-upi` marks `'paid'`, creates `PaymentTransaction` (`gateway: 'upi_direct'`), writes `AuditLog`. | **PASS** |
| **S6. Duplicate UTR Block & Rejection** | Reusing verified UTR on second order fails with `409 Conflict`; rejecting unverified UPI marks `verificationStatus: 'rejected'` & keeps `'pending'`. | **PASS** |
| **S7. Pickup Handover Ledger & Shift Sync** | `POST /api/v1/admin/orders/:id/verify-pickup` with counter cash collection marks completed, logs `PaymentTransaction`, updates active `PosShift`. | **PASS** |
| **S8. Delivery Default OFF + Toggle** | Delivery orders blocked (`400`) when disabled; allowed after `delivery-toggle` ON; toggling OFF keeps system pickup-first cleanly. | **PASS** |
| **S9. POS Multi-Payment & Split Billing** | POS sale with split `cash + upi + khata` computes totals and updates Khata + `PosShift` accurately. | **PASS** |
| **S10. POS Authorized Price Override** | `cashier` receives `403` when overriding unit rate; `owner` succeeds and writes `pos_price_override` into `AuditLog`. | **PASS** |
| **S11. Refund & Inventory Restock** | `POST /api/v1/admin/orders/:id/refund` with `restockItems: true` restores stock quantities and logs `return_customer` movement. | **PASS** |
| **S12. Expiring Batch & Movement Audit** | `GET /api/v1/admin/inventory/movements` returns FEFO batches expiring `<45` days and `StockMovement` history. | **PASS** |
| **S13. Daily Closing Reconciliation** | `GET /api/v1/admin/accounting/daily-closing` + `POST /api/v1/admin/accounting/daily-close` verifies cash drawer variance (`0` match) & closes shift. | **PASS** |
| **S14. Formula-Safe CSV Exports** | `/accounting/export/{orders,inventory,khata,purchases}.csv` all return `200 text/csv` with safe quoting. | **PASS** |
| **S15. Owner Password Recovery & Revocation** | `POST /admin/auth/recovery/request` + `/confirm` resets password and increments `tokenVersion`, immediately rejecting stale JWT (`401`). | **PASS** |
| **S16. Employee RBAC Isolation** | `cashier` receives `403` on `/staff`, `/backup/export`, and `/backup/restore`. | **PASS** |
| **S17. Automated Disk Backup Snapshot** | `POST /api/v1/admin/backup/run` writes timestamped JSON snapshot to disk; `GET /backup/snapshots` lists retained files. | **PASS** |
| **S18. Practical Lahar Catalog & Demo Isolation** | Seeded catalog verified to contain Dove Moisture bars/multipacks, Closeup, Dettol/Lux multipacks, shampoo sachets, and stays `demo_preview` until owner verifies live stock. | **PASS** |

---

## 3. Updated Final Verification Matrix (2026-12-02 • Commit `fa6a0cc` + Live Cloud Auth Upgrade)

| Workflow / Check Area | Exact Scope & Method Verified | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Backend Auth, Security, Pricing, OCR, POS, Khata, Suppliers, Reports & Encrypted Backup/Restore** | `npm test --prefix backend` (`Vitest` after `fa6a0cc`) | **PASS** | **`7/7` files, `44/44` tests (`25.41s`)** covering Brevo/email OTP rejection, Google token checks, anti-spoofing PoW challenges, duplicate `409`, unpaid `429`, shopkeeper approval/rejection, expiry restock, invoice OCR, POS, Khata, P&L, and 18-collection encrypted backup/restore. |
| **Customer Web Production Build & Shopkeeper Portal Build** | `vite build` (`VITE_API_URL=https://khushi-kirana-api.onrender.com/api/v1`) | **PASS** | `frontend/` (`1.60s`) & `admin-web/` (`2.10s`) exited `0`. |
| **Mobile Apps Typechecks & Shared Logic** | `tsc --noEmit` & `node --test` (`mobile-customer`, `mobile-shopkeeper`) | **PASS** | `0` TS errors; `3/3` + `3/3` unit tests passed. |
| **Customer + Shopkeeper Browser E2E Workflows** | Isolated Chromium E2E (`auth_browser_e2e.mjs`) | **PASS** | Verified guest checkout block -> Email registration + invalid OTP reject + valid OTP verify -> logout -> forgot/reset password -> login -> pending approval banner -> Shopkeeper Approve -> CRM Customer Block (`0` uncaught errors). |
| **4 Languages (`hi`, `en`, `hi-Latn`, `gu`) & Responsiveness (`360x780`, `1280x800`)** | Live Playwright check on `https://khushi-kirana-shop.pages.dev` & `https://khushi-kirana-portal.pages.dev` | **PASS** | `0px` horizontal overflow across all 14 customer routes & both portal viewports, all 4 languages verified, `/privacy` & `/terms` live (`0` `pageErrors`). |
| **Live Brevo Transactional Email Dispatch** | Live Render `/api/v1/auth/register` & `/auth/password/forgot` to `chhotuhirapura+khushiqa@gmail.com` + cleanup | **PASS** | `HTTP 201` & `HTTP 200` (`deliveryChannel: "brevo"`); QA user cleaned up (`deletedCount: 1`). Human check needed only to verify full inbox click-through with Turnstile solved on web UI. |
| **Live Security & Anti-Spoofing Protections** | Live curl against `https://khushi-kirana-api.onrender.com/api/v1` | **PASS** | Forged Google `idToken` -> `401`; bad Turnstile token -> `400`; spoofed `X-Khushi-App-Client` -> `403`; replayed PoW challenge -> `403`; guest `/orders` -> `401`; disabled SMS OTP -> `503`. |
| **Signed Production APKs (`artifacts/prod-apk/`)** | Rebuilt on `8e9db0e` (zero mobile changes in `582844d`/`fa6a0cc`) + `apksigner verify` | **PASS** | Customer `63M` (`SHA-1: d117c13f059b1adfd11d9aef5b878e3860d6f488`) & Shopkeeper `83M` (`SHA-1: c0862d3f85563af871fdfdd9b8885f4d7b1d4e29`). |
| **Interactive Human Google OAuth & Live Turnstile Checkout** | Live Google Identity Services + Turnstile widget scripts verified on `khushi-kirana-shop.pages.dev`; Google Consent `In production`; Web + Android Client IDs live | **HUMAN TEST REQUIRED** | Protected `accounts.google.com` login & interactive Turnstile bot check require real human sign-in & checkout verification on web and physical Android phone. |
| **Rebuilt `8e9db0e` APK On-Device Install & Smoke** | Earlier `e6bb56d` APK passed on `Medium_Phone_API_36.1`; post-`8e9db0e` cold-boot emulator install failed (`Broken pipe`) / stalled and was stopped | **PARTIAL / HUMAN TEST REQUIRED** | Test `artifacts/prod-apk/khushi-kirana-customer-prod.apk` & `khushi-kirana-shopkeeper-prod.apk` directly on physical Android phones. |
| **Paid SMS OTP (`OTP_PROVIDER=disabled`) & Live Payment (`PAYMENT_MODE=test`)** | Intentionally disabled/test on free-tier setup (`otpSmsEnabled: false`, `paymentMode: "test"`) | **PASS (BY DESIGN)** | Direct Merchant UPI & Cash at Store work at ₹0; paid SMS requires TRAI DLT (~₹5,900). |
