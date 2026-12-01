# Khushi Kirana — Maintenance & Technical Support Guide

This manual equips the store owner and any future technician to maintain Khushi Kirana reliably with clear backup, recovery, security, and troubleshooting routines.

---

## 1. Routine Operations Schedule

| Cadence | Task | Who Performs | How |
| :--- | :--- | :--- | :--- |
| **Daily (9:30 PM)** | Counter & UPI Reconciliation (`Daily Closing`) | Cashier / Owner | Open `Today's Sales & Closing -> Load Today's Closing Summary`, count cash drawer, submit `Close & Audit Day`. |
| **Daily (Automatic)** | Server Disk JSON Snapshot | Automated Scheduler | `scheduleAutomatedBackups()` runs in backend (`NODE_ENV !== 'test'`), retaining the 30 latest JSON snapshots in `BACKUP_DIR`. |
| **Weekly** | Offline Off-Site Backup Copy | Owner | Click **Full Backup JSON** + **Inventory CSV / Khata CSV / Orders CSV** and save copies to Google Drive or a USB drive. |
| **Monthly** | Physical Stock Reconciliation & Expiry Check | Inventory Staff / Owner | Open **Stock Movement Audit & Batch Expiry Tracker**, inspect <45 day expiring batches, adjust damaged/expired stock via `reconciliation`/`damage`. |
| **Quarterly** | Security & Dependency Review | Support Technician | Run `npm audit` on `backend/`, `frontend/`, `admin-web/`, rotate passwords/secrets if staff changes, and test restore on a staging DB. |

---

## 2. Backup & Restore Runbook

### Creating an Immediate Backup
- **UI (Owner Only):** `Today's Sales & Closing -> Save Server Snapshot` (stores file on server `BACKUP_DIR`) or `Full Backup JSON` (downloads file to laptop).
- **API:** `POST /api/v1/admin/backup/run` / `GET /api/v1/admin/backup/export`.

### Restoring from Backup After Server Failure
1. Ensure MongoDB is online and healthy (`/api/v1/health` shows `db: "connected"`).
2. Owner signs in -> calls `POST /api/v1/admin/backup/restore` with the JSON or AES-256-GCM encrypted off-site snapshot `{ snapshot, wipeExisting: false }` (or `true` when recovering an empty DB).
3. Verify `restoredCounts` across all 18 collections (`StoreSettings`, `Product`, `User`, `Supplier`, `SupplierInvoice`, `PurchaseOrder`, `PricingRule`, `Coupon`, `Order`, `Expense`, `KhataLedgerEntry`, `InventoryBatch`, `StockMovement`, `PosShift`, `PaymentTransaction`, `Refund`, `WebhookEvent`, `AuditLog`).

### Releasing Updated Production Android Builds
1. Bump `versionCode` (+1) and `versionName` in `mobile-customer/android/app/build.gradle` / `mobile-shopkeeper/android/app/build.gradle`.
2. Update `server.js` (`/api/v1/app/version`) to match the new release string.
3. Run `PROD_API_URL=https://api.yourdomain/api/v1 bash ./scripts/build-prod-android.sh` (enforces HTTPS strict XML + production release keystore) and upload to Google Play Console or APK hosting.

---

## 3. Troubleshooting Common Issues

| Symptom | Likely Cause | Exact Resolution |
| :--- | :--- | :--- |
| **Mobile app cannot connect on local shop Wi-Fi** | Laptop Wi-Fi IP changed from `192.168.31.242` or firewall blocked port `5001` | Run `node scripts/sync-mobile-lan.mjs`, restart `npm run dev:lan`, and rebuild LAN APKs via `bash ./scripts/build-local-lan-android.sh` if IP changed. |
| **Chrome warns "File might be harmful" on APK** | Normal Android warning for HTTP / sideloaded APKs outside Google Play Store | Tap **Download anyway** -> Open -> Allow **Install unknown apps** for Chrome once. |
| **Customer says "I paid UPI" but order shows Pending** | Direct Merchant UPI requires shopkeeper verification | Open your bank/PhonePe/GPay app; confirm exact rupees & UTR; ONLY then click **Confirm UPI Received** in Orders. Never rely solely on customer screenshots. |
| **Owner forgot admin password** | Lost credentials | Click **Forgot Owner Password? Reset via 2FA / Host Secret** on portal login (`POST /admin/auth/recovery/request` + `/confirm`). Old JWT sessions invalidate automatically. |
| **Production server fails to start (`FATAL_PRODUCTION_CONFIG`)** | Weak/missing `JWT_SECRET`, `ADMIN_BOOTSTRAP_SECRET`, localhost CORS, or `PAYMENT_MODE=live` without Razorpay keys | Set all mandatory variables in `.env` per `PRODUCTION_DEPLOYMENT_GUIDE.md` and restart. |
