# Khushi Kirana — Commercial Readiness Report

**Prepared for Client Handover:** Khushi Kirana (`खुशी किराना`)  
**Owner:** Anil Singh (Annu Heerapura) • **Phone / WhatsApp:** `+91 9329341756`  
**Location:** Bhikampura Road, Opposite SBI Bank, Lahar, District Bhind, Madhya Pradesh – 477445, India  
**Repository Branch:** `dev/production-upgrade` (`main` untouched)  
**Assessment Standard:** Honest Commercial Classification (zero fabricated credentials, GSTIN, UPI IDs, GPS, or unverified test claims)

---

## 1. Executive Summary

Khushi Kirana is a complete multi-channel grocery platform (Customer Web Storefront, Private Shopkeeper Web Portal, Customer Android App, Private Shopkeeper Android App, Node.js/Express API, and MongoDB database) tailored for a neighborhood kirana business operating **Store Pickup First** (`Pickup ON`, `Home Delivery OFF` by default with instant toggle).

At this stage, **all core software workflows and safety controls are implemented and verified in local LAN / automated QA environments**, while **external live services (cloud hosting, domain, production database, SMS/WhatsApp gateway, live Razorpay keys, shopkeeper's real bank-linked UPI ID, and physical inventory verification)** await client inputs and external account setup before public launch.

---

## 2. Domain-by-Domain Readiness Classification

| Domain | Classification | Current State & Honest Details |
| :--- | :--- | :--- |
| **Store Identity, Lahar Address & Timings** | **Implemented & Tested** | `Khushi Kirana`, Owner `Anil Singh (Annu Heerapura)`, `+91 9329341756`, `Bhikampura Road, Opposite SBI Bank, Lahar, Bhind, MP 477445`, `07:00–21:30`, `20 mins` pickup prep. Syncs live via SSE + API. |
| **Pickup-First Fulfillment & OTP/QR Handover** | **Implemented & Tested** | Pickup default ON; customer receives 6-digit OTP + QR token; shopkeeper verifies OTP/QR and collects cash/counter UPI before completion. |
| **Instant Home Delivery Toggle** | **Implemented & Tested** | Default `OFF` (`demo_preview`/pilot). Shopkeeper toggle immediately enables/disables new delivery orders without disrupting existing active delivery orders. |
| **Direct Merchant UPI (`upi_direct`) Flow** | **Implemented & Tested** | Generates order-specific `upi://pay?...` deep-link & displays Merchant UPI ID/QR. Customer UTR ref submission strictly keeps order `pending`; shopkeeper/owner manually checks bank/PhonePe/GPay app and confirms UTR (`409` duplicate UTR block + `AuditLog` + `PaymentTransaction`). |
| **Owner Payment Settings & RBI/Fee Guardrails** | **Implemented & Tested** (Code) / **Requires Client Business Info** (Live VPA) | Strictly gated by `requireRoles('owner')`. Client must enter their real bank-verified Merchant UPI ID (`@ybl` / `@okaxis` / etc.) and optionally upload static QR before enabling for customers. |
| **Razorpay Payment Gateway** | **Implemented & Tested** (Test Mode) / **Awaiting External Configuration** (Live Keys) | HMAC webhook & payment verification complete in `PAYMENT_MODE=test`. Public live acceptance requires KYC-approved `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. |
| **Counter POS Billing (Cash, UPI, Khata, Split)** | **Implemented & Tested** | Shared live inventory, Khata credit checks, split payment (`cash + upi + khata`), offline local queue sync, authorized `owner`/`admin`-only line price override (logged in `AuditLog`), and GST / Non-GST receipt clarity (`TAX INVOICE` vs `RETAIL ESTIMATE / CASH MEMO`). |
| **Digital Khata (Customer & Supplier Ledger)** | **Implemented & Tested** | Append-only ledger (`KhataLedgerEntry`), credit-limit enforcement, repayment collection, supplier payable tracking, and CSV export (`khata.csv`). |
| **Inventory Batches, Expiry & Stock Audit** | **Implemented & Tested** | Atomic FEFO deduction (`InventoryBatch`), `StockMovement` ledger (`sale_online`, `sale_pos`, `return_customer`, `reconciliation`, `purchase`), expiry alert view (<45 days), and refund restock toggle. |
| **Daily Closing & Accounting CSV Exports** | **Implemented & Tested** | Daily expected cash drawer vs actual cash closing (`GET /admin/accounting/daily-closing`, `POST /admin/accounting/daily-close`), P&L report, and 4 formula-safe CSV exports (`orders.csv`, `inventory.csv`, `khata.csv`, `purchases.csv`). |
| **Real-World Lahar Catalog & Demo Isolation** | **Implemented & Tested** (Demo Mode) / **Requires Client Business Information** (Real Stock) | `inventoryMode` remains `demo_preview`. Sample items (including Dove Moisture bars/multipacks, Closeup, Dettol/Lux multipacks, Clinic Plus/Sunsilk/Head & Shoulders shampoo sachets, Parachute Coconut Oil) are labeled Sample until verified real by shopkeeper. |
| **Owner Password Recovery & RBAC** | **Implemented & Tested** (Dev/Test OTP) / **Awaiting External Configuration** (Live SMS OTP) | Owner OTP password reset revokes prior JWT sessions (`tokenVersion += 1`). Staff/cashier roles are blocked (`403`) from payment settings, staff management, backups/restore, and demo-to-live transition. Live SMS delivery awaits MSG91/Fast2SMS key. |
| **Automated Backups & Disaster Recovery** | **Implemented & Tested** | Automated periodic JSON snapshot writer (`writeBackupSnapshotToDisk`, up to 30 retained files), manual owner trigger, JSON download, and `restoreBackupSnapshot` verified. Cloud off-site object storage (S3/R2) is optional for production. |
| **Web Apps & Android APKs** | **Implemented & Tested** (LAN Build) | Customer & Shopkeeper Web bundles (`vite build`), React Native Android LAN release APKs (`mobile-customer`, `mobile-shopkeeper`), direct `/downloads/khushi-kirana-customer.apk` distribution. Play Store publishing or public HTTPS URLs depend on final production deploy. |
| **Physical Store Hardware (Thermal Printer / Barcode Scanner)** | **Requires Physical Hardware** | Thermal receipt formatting & barcode search fields work cleanly via browser print / camera / USB HID keyboard scanner emulation, but physical printer/scanner pairing at Lahar counter has not been tested on-site. |
| **GSTIN, Bank Account, GPS Coordinates** | **Requires Client Business Information** | Intentionally left blank / unfabricated. Owner enters GSTIN (only if GST registered), exact UPI ID, and verifies store GPS pin directly. |

---

## 3. Security & Dependency Hygiene (`npm audit`)

Audited locally with `npm audit --json`:
- **`backend/`:** `0 critical`, `0 high`, `4 moderate` (`exceljs`, `express`, `qs`, `uuid`).
- **`frontend/`:** `0 critical`, `1 high` (`vite` dev-server/build dep), `3 moderate` (`esbuild`, `react-router`, `react-router-dom`).
- **`admin-web/`:** `0 critical`, `1 high` (`vite` dev-server/build dep), `1 moderate` (`esbuild`).

Mitigations already enforced in application code:
- Role-based access control (`requireRoles('owner')` on financial/payment/staff/backup/live-transition routes), TOTP 2FA support, brute-force lockouts, `NoSQL` sanitization, `Helmet` security headers, CSV formula escaping (`'`), atomic inventory transactions, duplicate UTR rejection (`409`), and strict fail-closed production startup checks (`validateProductionConfig`).
- **Action before public internet launch:** Review Vite/React Router minor upgrades during scheduled maintenance and never run dev servers with ephemeral secrets in production (`JWT_SECRET`, `ADMIN_BOOTSTRAP_SECRET` must be set in `.env` / cloud secret manager).
