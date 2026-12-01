# Khushi Kirana — Final Autonomous QA & Bug Fix Report

**Date:** 2026-12-01  
**Branch:** `dev/production-upgrade` (`main` untouched)  
**Scope:** Independent End-to-End Testing, Debugging, Fixing & Verification across Customer Website, Shopkeeper Portal, Customer Android App, Shopkeeper Android App, and Backend APIs.

---

## 1. Executive Summary
- **Backend Automated QA (`npm test --prefix backend`):** **5/5 files, 32/32 tests passed (`20.11s`)**.
- **Playwright Browser E2E (`node tests/browser-e2e.mjs`):** **18/18 assertions passed**, `0` console errors, `0` page errors, `0` failed requests, `0` broken images, `0` overflow across `320px–768px` (load `3196ms`, products API `93ms`).
- **Autonomous Cross-App Full QA (`node tests/autonomous-full-qa.mjs`):** **All 5 end-to-end pillars PASSED**, `0` failures.
- **Native Android Functional LAN QA (`node tests/native-android-smoke.mjs` on `emulator-5554`, `adbReverseActive: false`):** **PASS** (verified HTTP APK download SHA-256 parity, 166 products loaded, Hindi categories & tabs, `"Oil"` search, Basket Lahar pickup screen, Account Lahar details, Shopkeeper private login & Orders dashboard).
- **Android Browser (Chrome) APK Download & Install Verification:** Verified downloading `/downloads/khushi-kirana-customer.apk` directly inside Android Chrome over LAN IP (`192.168.31.242:5001`) -> saved `/sdcard/Download/khushi-kirana-customer.apk` (`66,129,045` bytes), SHA-256 matched build artifact (`4ed09e27245ab1ec5010f9572e72f8b2fe0aa17ec77d9bd31fc5a3bcd9e97900`), and `adb install -r` succeeded (`Success`).

---

## 2. Defects Discovered & Fixed Autonomously

| Area | Root Cause Defect Found | Fix Implemented & Verified |
|---|---|---|
| **APK Download Compatibility** | `Cache-Control: no-store`, Helmet `X-Download-Options: noopen`, `Strict-Transport-Security` on plain HTTP dev servers, compression wrapping `/downloads`, and missing `<a download type="...apk">` attributes can stall/block Android `DownloadManager` & OEM browsers. Android Chrome also pauses sideloaded `.apk` files at `.pending` (~48.8 MB) behind the `"File might be harmful -> Download anyway"` prompt. | Disabled dev `HSTS` over HTTP ([`securityMiddleware.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/middleware/securityMiddleware.js)), excluded `/downloads` from `compression`, switched to `res.sendFile` with `Cache-Control: private, no-cache, must-revalidate`, `Accept-Ranges: bytes`, removed `X-Download-Options`, added `/downloads` HTML page ([`server.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/server.js)), and added Hero CTA + `<a download type="application/vnd.android.package-archive">` ([`Home.jsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/frontend/src/pages/Home.jsx), [`Footer.jsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/frontend/src/components/Footer.jsx)). Verified via Playwright click, `curl`, Android Chrome download + install. |
| **`adminUpdateProduct` Silent Price/Stock No-Op** | Sending `{ price, purchaseCost, mrp, stockQty }` from Shopkeeper UI/mobile left `sellingPricePaise` and single-variant prices unchanged because only `*Paise` keys were checked (`135 !== 142` caught by QA). | Mapped rupee/unit fields (`price`, `purchaseCost`, `mrp`, `stockQty`) and single-variant prices in [`productController.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/controllers/productController.js) + emitted `product:updated` on both creation & edit. |
| **`adminCreateProduct` Unit Mismatch** | Adding a single unit/pack (`stockUnit: 'unit'`) for a gram/ml-categorized item (`baseUnit: 'ml'`) stored `1` as `1 ml` instead of `1 unit`, causing immediate false out-of-stock errors during checkout (`[400, 400]` caught by concurrency QA). | Prioritized explicit `stockUnit` unit conversion (`toBaseUnitQuantity`) when determining `baseUnit` in [`productController.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/controllers/productController.js). Verified concurrent order test passed `[201, 400]`. |
| **Invoice Scanner `pakka_gst` & Rollback Bug** | Mobile Shopkeeper [`InvoiceScannerScreen.tsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-shopkeeper/src/screens/InvoiceScannerScreen.tsx) sent `documentType: 'pakka_gst'` instead of Mongoose enum `'gst_invoice'`, and checked `inv.status === 'applied'` instead of `'approved_applied'`. | Updated UI to use `'gst_invoice'` & `['applied', 'approved_applied']`, and added `'pakka_gst' -> 'gst_invoice'` normalization in [`khataSupplierAccountingController.js`](file:///Users/arjunsinghrajawat/Desktop/khushi/backend/src/controllers/khataSupplierAccountingController.js). |
| **Mobile Digital Khata & P&L Field Mismatches** | [`BusinessKhataScreen.tsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-shopkeeper/src/screens/BusinessKhataScreen.tsx) posted `amountRupees` instead of `amountPaise` to `/admin/khata/:id/repay` and read flat P&L keys instead of `revenue.*`/`profitability.*`; [`AccountScreen.tsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/mobile-customer/src/screens/AccountScreen.tsx) read `khataSummary.balancePaise` instead of `khataSummary.account?.khataBalancePaise`. | Fixed all payload and response keys across both mobile apps, re-verified `tsc --noEmit` (`0` errors) and rebuilt both APKs. |
| **Real-Time Portal Sync & Web Error Recovery** | `admin-web` SSE listened only to `order:new`/`order:updated` (not `product:updated`/`price:updated`), and Customer Web `Home.jsx` swallowed `/products` failures with empty state. | Subscribed `admin-web` [`App.jsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/admin-web/src/App.jsx) to `product:updated`/`price:updated` and added visible error + Retry card to [`Home.jsx`](file:///Users/arjunsinghrajawat/Desktop/khushi/frontend/src/pages/Home.jsx). |

---

## 3. Verified Journey Coverage
- **Customer Journey:** App download (`5001` & `5173`), OTP registration/login, 166 products + PNG category assets, Hindi/English/Hinglish/Gujarati search (`Oil`, `Tel`, `तेल`, `Chawal`, `Dal`, `ખાંડ`), Dairy/Ghee prohibition (`0`), Wishlist add/remove, Cart steppers, Rural address & GPS coordinates, Test-mode Razorpay payment + signature verification, Store Pickup OTP & QR handover, Tracking & Repeat Order, Call/WhatsApp links, AI Shopping Assistant, all 4 UI languages.
- **Shopkeeper Journey:** Private login (`owner@khushikirana.local`), Dashboard stats, Product create/edit/delete & WebP upload, Barcode modal/lookup, Auto-pricing & unit conversion, Kachha & Pakka GST invoice scan, Suppliers, Order packing & OTP handover, POS billing (Cash/UPI/Khata), Khata repayment, Customer CRM, P&L Accounting reports, Store Settings sync, Instant Delivery ON/OFF toggle, Backup export & restore.
- **Real-Time Sync & Concurrency:** Verified SSE stream emits `connected`, `store:config`, `product:updated`, `notification`, `order:new`; verified atomic concurrent stock race allows exactly 1 winner (`[201, 400]`), cancellation restores stock (`0 -> 1`), and partial refunds succeed.

---

## 4. Verified Artifacts, URLs & Evidence
- **Live Customer Website:** `http://192.168.31.242:5173/` (local: `http://127.0.0.1:5173/`)
- **Live Private Shopkeeper Portal:** `http://192.168.31.242:5174/` (local: `http://127.0.0.1:5174/`)
- **Live LAN Backend API:** `http://192.168.31.242:5001/api/v1` (`/api/health` -> `200 ok`)
- **Verified Customer APK Download URL:** `http://192.168.31.242:5001/downloads/khushi-kirana-customer.apk` (mobile landing page: `http://192.168.31.242:5001/downloads`)
  - Size: `66,129,045` bytes (`v2.0.0`, `versionCode 1`, built `Dec 1 17:22`)
  - SHA-256: `4ed09e27245ab1ec5010f9572e72f8b2fe0aa17ec77d9bd31fc5a3bcd9e97900`
- **Private Shopkeeper APK Path (DO NOT publish publicly):** [`artifacts/apk/khushi-kirana-shopkeeper.apk`](file:///Users/arjunsinghrajawat/Desktop/khushi/artifacts/apk/khushi-kirana-shopkeeper.apk)
  - Size: `87,120,599` bytes (`v2.0.0`, `versionCode 1`, built `Dec 1 17:22`)
  - SHA-256: `537967f480083a9173803a2a8b13b2112ecc9f76566c8b8898d455342ab3e2f2`
- **Android Emulator Evidence Screenshots (`adbReverseActive: false`):**
  - [`customer-home-hindi-catalog.png`](file:///Users/arjunsinghrajawat/Desktop/khushi/artifacts/qa-screenshots/customer-home-hindi-catalog.png)
  - [`customer-search-oil.png`](file:///Users/arjunsinghrajawat/Desktop/khushi/artifacts/qa-screenshots/customer-search-oil.png)
  - [`customer-basket-lahar-pickup.png`](file:///Users/arjunsinghrajawat/Desktop/khushi/artifacts/qa-screenshots/customer-basket-lahar-pickup.png)
  - [`customer-account-lahar-details.png`](file:///Users/arjunsinghrajawat/Desktop/khushi/artifacts/qa-screenshots/customer-account-lahar-details.png)
  - [`shopkeeper-lan-connected.png`](file:///Users/arjunsinghrajawat/Desktop/khushi/artifacts/qa-screenshots/shopkeeper-lan-connected.png)
  - [`shopkeeper-orders-dashboard.png`](file:///Users/arjunsinghrajawat/Desktop/khushi/artifacts/qa-screenshots/shopkeeper-orders-dashboard.png)

## 5. Remaining Physical-Device Limitations
- Only Android emulator (`emulator-5554`) was attached via ADB during autonomous execution (`adb devices -l` showed no physical USB handset attached). All real-hardware network paths (`adbReverseActive: false`, `192.168.31.242` HTTP + Chrome APK sideloading) were exercised against the LAN stack; physical handset hardware-camera barcode scanning & Wi-Fi sideload installation on your specific phone model remain for final owner verification.
- Preserved Lahar business configuration remains untouched in `demo_preview` mode (`Khushi Kirana`, `Anil Singh (Annu Heerapura)`, `Bhikampura Road, Opposite SBI Bank, Lahar, Bhind, MP – 477445`, `+91 9329341756`, `07:00 – 21:30`, `20 mins` pickup, Pickup ON, Delivery OFF).
