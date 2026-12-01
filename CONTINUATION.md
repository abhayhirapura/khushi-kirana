# Khushi Kirana — Continuation Log

## Latest Verified State: Autonomous Full QA & APK Download Verification Complete (`dev/production-upgrade`)
- **APK Download Hardening & Verification:**
  - Removed HTTP dev `HSTS` & `X-Download-Options: noopen`, skipped `compression` on `/downloads`, configured `res.sendFile` with `Cache-Control: private, no-cache, must-revalidate` + byte-range support, added `/downloads` landing page, and updated Hero/Footer download links (`<a download type="application/vnd.android.package-archive">`).
  - Verified full download over HTTP (`192.168.31.242:5001/downloads/khushi-kirana-customer.apk`), Website Hero/Footer Playwright click, and Android Chrome (`emulator-5554` -> `"Download anyway"` -> `/sdcard/Download/khushi-kirana-customer.apk` -> `66,129,045` bytes -> SHA-256 `4ed09e27245ab1ec5010f9572e72f8b2fe0aa17ec77d9bd31fc5a3bcd9e97900` -> `adb install -r Success`).
- **Additional Bugs Fixed & Verified:**
  - `adminUpdateProduct` price/cost/mrp/stock & single-variant updates + `product:updated` SSE emit.
  - `adminCreateProduct` unit sync when `stockUnit` is specified cleanly.
  - Shopkeeper mobile `InvoiceScannerScreen` (`gst_invoice`, `approved_applied`), `BusinessKhataScreen` (`amountPaise` repayment & `revenue`/`profitability` P&L fields), Customer mobile `AccountScreen` (`account.khataBalancePaise`), `admin-web` SSE product/price sync, and Customer Web `Home.jsx` error/retry state.
- **All Post-Edit Automated Checks Passing:**
  - `npm test --prefix backend`: **5/5 files, 32/32 tests passed (`20.11s`)**
  - `node tests/browser-e2e.mjs`: **18/18 assertions passed**
  - `node tests/autonomous-full-qa.mjs`: **PASS** (`0` failures, live SSE & concurrency `[201, 400]` verified)
  - `node tests/native-android-smoke.mjs`: **PASS** (`adbReverseActive: false`, 6 emulator screenshots saved)
  - `npm run build` + `mobile-customer` & `mobile-shopkeeper` `tsc --noEmit` (`0` errors) + runtime unit tests (`3/3` + `3/3`).
  - Created [`FINAL_AUTOMATED_QA_REPORT.md`](FINAL_AUTOMATED_QA_REPORT.md).
- **Preserved Business Details (`demo_preview` mode):**
  - `Khushi Kirana` (`खुशी किराना`) • Owner: `Anil Singh (Annu Heerapura)` • `+91 9329341756` • `Bhikampura Road, Opposite SBI Bank, Lahar, District Bhind, Madhya Pradesh – 477445` • `07:00 – 21:30` • Prep `20 mins` • Pickup ON, Delivery OFF.

## Next Immediate Owner Step
1. On your physical Android phone (same Wi-Fi), open Chrome -> `http://192.168.31.242:5001/downloads/khushi-kirana-customer.apk` (or tap **Download Android App** on `http://192.168.31.242:5173/`). When Chrome asks *"File might be harmful"*, tap **Download anyway**, then tap **Open / Install**.
2. Once installed and verified on your phone, let us know to begin **Real Inventory Setup** (real kirana products, stock, prices, photos) before switching `inventoryMode` from `demo_preview` to `verified_live`.
