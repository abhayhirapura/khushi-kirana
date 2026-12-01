# Khushi Kirana — Commercial Readiness Report

**Prepared for Client Handover:** Khushi Kirana (`खुशी किराना`)  
**Owner:** Anil Singh (Annu Heerapura) • **Phone / WhatsApp:** `+91 9329341756`  
**Location:** Bhikampura Road, Opposite SBI Bank, Lahar, District Bhind, Madhya Pradesh – 477445, India  
**Repository Branch:** `dev/production-upgrade` (`main` untouched)  
**Assessment Standard:** Honest Commercial Classification (zero fabricated credentials, GSTIN, UPI IDs, GPS, or unverified test claims)

---

## 1. Executive Summary

Khushi Kirana is a complete multi-channel grocery platform (Customer Web Storefront, Private Shopkeeper Web Portal, Customer Android App, Private Shopkeeper Android App, Node.js/Express API, and MongoDB database) built for a real neighborhood kirana store operating **Store Pickup First** (`Pickup ON`, `Home Delivery OFF` by default with instant toggle).

All core software workflows, RBAC restrictions, fail-closed production startup guards, full 14-collection backup/restore, and permanent hosting templates (`render.yaml`, Cloudflare Pages/Netlify configs, and strict `-PprodRelease=true` Android signing scripts) are implemented and verified. External cloud accounts, domain registration, DLT/SMS keys, real bank-linked Merchant UPI VPA, and physical inventory verification remain cleanly separated for client authorization prior to public go-live.

---

## 2. Domain-by-Domain Readiness Classification

| Domain | Classification | Current State & Honest Details |
| :--- | :--- | :--- |
| **Store Identity, Lahar Address & Timings** | **Implemented & Tested** | `Khushi Kirana`, Owner `Anil Singh (Annu Heerapura)`, `+91 9329341756`, `Bhikampura Road, Opposite SBI Bank, Lahar, Bhind, MP 477445`, `07:00–21:30`, `20 mins` pickup prep. Syncs live via SSE + API. |
| **Pickup-First Fulfillment & OTP/QR Handover** | **Implemented & Tested** | Pickup default ON; customer receives 6-digit OTP + QR token; shopkeeper verifies OTP/QR and collects cash/counter UPI before handover. |
| **Instant Home Delivery Toggle** | **Implemented & Tested** | Default `OFF`. Shopkeeper toggle enables/disables new delivery orders without disrupting existing active delivery orders. |
| **Direct Merchant UPI (`upi_direct`) Flow** | **Implemented & Tested** | Generates order-specific `upi://pay?...` deep-link & displays Merchant UPI ID/QR. Customer UTR ref submission strictly keeps order `'pending'`; shopkeeper verifies in bank/UPI app before confirming (`409` duplicate UTR protection + `AuditLog` + `PaymentTransaction`). |
| **Owner-Only Payment Settings & Wizard** | **Implemented & Tested** (Code) / **Requires Client Business Info** (Live VPA) | Enforced by `requireRoles('owner')` in both **Store Settings & UPI** and **Setup Wizard Step 4**. Client enters real bank-verified Merchant UPI ID before enabling. |
| **Razorpay Gateway (Optional)** | **Implemented & Tested** (Test Mode) / **Awaiting External Configuration** (Live Keys) | HMAC webhook & payment verification tested in `PAYMENT_MODE=test`. Kept optional (`~2% + 18% GST` fee); live activation requires client Razorpay KYC keys. |
| **Counter POS Billing (Cash, UPI, Khata, Split)** | **Implemented & Tested** | Shared live inventory, Khata credit checks, split payment (`cash + upi + khata`), offline queue sync, authorized `owner`/`admin`-only line price override (logged in `AuditLog`), and GST / Non-GST receipt labeling. |
| **Digital Khata (Customer & Supplier Ledger)** | **Implemented & Tested** | Append-only ledger (`KhataLedgerEntry`), credit-limit enforcement, repayment collection, supplier payable tracking, and authenticated CSV export. |
| **Inventory Batches, Expiry & Stock Audit** | **Implemented & Tested** | Atomic FEFO deduction (`InventoryBatch`), `StockMovement` ledger, expiry alert view (`<45` days), authenticated Inventory CSV download, and refund restock option. |
| **Daily Closing & Accounting CSV Exports** | **Implemented & Tested** | Daily expected cash drawer vs actual cash closing (`daily-closing`, `daily-close`), P&L report, and 4 authenticated formula-safe CSV downloads (`orders.csv`, `inventory.csv`, `khata.csv`, `purchases.csv`). |
| **Lahar Catalog & Demo Isolation** | **Implemented & Tested** (`demo_preview`) / **Requires Client Business Info** (Real Stock) | Catalog stays isolated in `demo_preview` (sample items including Dove Moisture bars/multipacks, Closeup, Dettol/Lux multipacks, shampoo sachets, Parachute hair oil) until owner verifies real prices/stock and switches to `verified_live`. |
| **Free Auth & Recovery (Zero SMS Cost)** | **Implemented & Tested** | Customer Web ([`Login.jsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/frontend/src/pages/Login.jsx)) and Customer APK ([`AccountScreen.tsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-customer/src/screens/AccountScreen.tsx)) inspect `/api/v1/orders/store-config` (`authCapabilities.otpSmsEnabled`) and default cleanly to free Phone/Email + Password login/registration when SMS is disabled. Owner recovery supports free TOTP 2FA & host bootstrap secret in addition to OTP. |
| **18-Collection Encrypted Backups & Restore** | **Implemented & Tested** | Covers all 18 operational collections (`StoreSettings`, `Product`, `User`, `Supplier`, `SupplierInvoice`, `PurchaseOrder`, `PricingRule`, `Coupon`, `Order`, `Expense`, `KhataLedgerEntry`, `InventoryBatch`, `StockMovement`, `PosShift`, `PaymentTransaction`, `Refund`, `WebhookEvent`, `AuditLog`) with AES-256-GCM encryption + off-site Cloudinary/GitHub upload hooks & verified wipe/restore. |
| **₹0/mo Free Cloud & Signed Production APKs** | **Implemented & Tested** (Configs & Signing) / **Awaiting Client Accounts & Deploy Approval** | Declarative [`render.yaml`](file:///Users/arjunsinghrajawat/Desktop/khushi/render.yaml) (`plan: free`), Cloudflare Pages `_redirects`/`_headers`, Cloudinary image storage ([`mediaService.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/services/mediaService.js)), GitHub Releases APK link (`APK_DOWNLOAD_URL`), and strict `-PprodRelease=true` Android signing via [`build-prod-android.sh`](file:///Users/arjunsinghrajawat/Desktop/khushi/scripts/build-prod-android.sh). |
| **Physical Store Hardware (Thermal Printer / Barcode Scanner)** | **Requires Physical Hardware** | Print layout & barcode fields implemented; physical counter printer/USB scanner pairing to be verified on-site. |
| **GSTIN, Merchant Bank VPA, Exact Shop GPS** | **Requires Client Business Information** | Left unfabricated for owner verification before launch. |

---

## 3. Security & Dependency Audit Status (`npm audit`)

After safe non-breaking updates (`vite@^7.3.8`, `@vitejs/plugin-react@^4.7.0`, `express@4.22.3`, `qs@6.16.2`):
- **`admin-web/`:** **0 vulnerabilities** (`0 critical`, `0 high`, `0 moderate`, `0 low`).
- **`frontend/`:** **0 critical, 0 high**, `2 moderate` (`react-router` / `react-router-dom` v6 vs breaking v7 SSR/redirect advisories; CSR-only app without SSR or user-driven redirect targets, intentionally avoiding `--force` breaking v7 upgrade).
- **`backend/`:** **0 critical, 0 high**, `2 moderate` (`exceljs` -> `uuid <11.1.1` v3/v5/v6 buffer bounds advisory; `--force` would downgrade `exceljs` to `3.4.0` so kept safe and unused directly).
- **Production Guards Enforced in Code:** Helmet headers, HSTS in production, strict non-localhost origin allowlist (`CUSTOMER_APP_ORIGINS`, `ADMIN_APP_ORIGINS`), NoSQL payload sanitizer, OTP/login rate limits + account locks, TOTP 2FA, JWT `tokenVersion` revocation, duplicate UTR block (`409`), CSV formula sanitization, and fail-closed `validateProductionConfig()` requiring strong `JWT_SECRET` (32+ chars), managed `MONGODB_URI`, and explicit `PAYMENT_MODE`.
