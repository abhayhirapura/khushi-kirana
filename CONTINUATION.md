# Khushi Kirana — Continuation Log

## Latest Verified State: Commercial Client Delivery Complete (`dev/production-upgrade`)
- **Commercial Features Implemented & Verified:**
  - **Direct Merchant UPI (`upi_direct`) + Owner-Only Payment Settings:** Order-specific `upi://pay?...` URI, customer UTR reference submission (`pending` until shopkeeper confirms), bank-verified shopkeeper confirm/reject (`adminConfirmDirectUpiPayment`) with `409` duplicate UTR protection, audit log, and strict `requireRoles('owner')` guard.
  - **POS & Return Enhancements:** Split payments (`cash + upi + khata`), authorized `owner`/`admin`-only line price override (logged in `AuditLog`), GST/Non-GST receipt header clarity, and return-with-restock (`restockItems: true`) on `adminRefundOrder`.
  - **Daily Closing, Stock/Expiry Audit, CSV Exports & Scheduled Backups:** Daily cash drawer reconciliation (`/accounting/daily-closing`, `/accounting/daily-close`), `/inventory/movements` (<45-day expiry + ledger), CSV exports (`orders.csv`, `inventory.csv`, `khata.csv`, `purchases.csv`), automated disk snapshots (`scheduleAutomatedBackups`, `/backup/snapshots`, `/backup/run`), Owner OTP password recovery (`/admin/auth/recovery/*` with token revocation), strict `requireRoles('owner')` on staff/backup/live-transition routes, and practical Lahar catalog staples (Dove Moisture, Closeup, shampoo sachets, soap multipacks).
  - **UI Updates:** Customer Web (`Checkout.jsx`, `OrderTracking.jsx`), Shopkeeper Portal (`App.jsx` Daily Ops + Owner Tools, `OrdersPanel.jsx`, `PosPanel.jsx`, `ProductsInventoryPanel.jsx`, `StoreSettingsPanel.jsx`, `BusinessPanels.jsx`), and both Mobile Apps (`mobile-customer`, `mobile-shopkeeper`).
- **Verification (Post-Final Edits):**
  - `npm test --prefix backend`: **6/6 files, 38/38 tests passed (`18.06s`)**
  - `node tests/browser-e2e.mjs`: **18/18 assertions passed**
  - `node tests/autonomous-full-qa.mjs`: **PASS (`0` failures)**
  - `npm run build --prefix frontend` (`1.84s`) & `npm run build --prefix admin-web` (`1.93s`): **PASS**
  - `mobile-customer` & `mobile-shopkeeper`: `tsc --noEmit` (`0` errors) + runtime unit tests (`3/3` + `3/3`)
  - `bash ./scripts/build-local-lan-android.sh` + `node tests/native-android-smoke.mjs`: **PASS** (`adbReverseActive: false`, Customer APK `66,130,297` bytes, Shopkeeper APK `87,121,891` bytes)
- **9 Client Deliverables Created:** `COMMERCIAL_READINESS_REPORT.md`, `CLIENT_HANDOVER_GUIDE.md`, `SHOPKEEPER_USER_MANUAL_HI.md`, `PRODUCTION_DEPLOYMENT_GUIDE.md`, `PAYMENT_SETUP_GUIDE_HI.md`, `REAL_INVENTORY_SETUP_GUIDE_HI.md`, `MAINTENANCE_AND_SUPPORT_GUIDE.md`, `RECURRING_COST_REPORT.md`, `COMMERCIAL_ACCEPTANCE_TEST_REPORT.md`.

## Next Steps for Owner (Client Handover)
1. Follow [`CLIENT_HANDOVER_GUIDE.md`](CLIENT_HANDOVER_GUIDE.md) and [`PAYMENT_SETUP_GUIDE_HI.md`](PAYMENT_SETUP_GUIDE_HI.md) to rotate initial owner credentials, enable 2FA, and enter real bank-verified Merchant UPI ID.
2. Follow [`REAL_INVENTORY_SETUP_GUIDE_HI.md`](REAL_INVENTORY_SETUP_GUIDE_HI.md) to replace demo prices/stocks with verified shop inventory before switching from `demo_preview` to `verified_live`.
3. When ready to go live on the public internet, follow [`PRODUCTION_DEPLOYMENT_GUIDE.md`](PRODUCTION_DEPLOYMENT_GUIDE.md).
