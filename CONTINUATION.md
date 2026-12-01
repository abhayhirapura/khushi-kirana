# Khushi Kirana — Continuation Log

## Latest Verified State: Physical Android Connectivity & UX Fix Complete (`dev/production-upgrade`)
- **Root Cause Resolved:**
  - Both Android release APKs previously inlined `EXPO_PUBLIC_API_URL=http://127.0.0.1:5001/api/v1` from `.env.local` (which worked only on emulator via `adb reverse` and failed on physical Android devices), while `khushi_network_security.xml` blocked HTTP cleartext to LAN IP `192.168.31.242`.
  - Fixed via [`scripts/sync-mobile-lan.mjs`](scripts/sync-mobile-lan.mjs) & [`scripts/build-local-lan-android.sh`](scripts/build-local-lan-android.sh) (`http://192.168.31.242:5001/api/v1`, cleartext permitted ONLY in local `khushi_network_security.xml`, while production `-PprodRelease=true` stays HTTPS-only via `khushi_network_security_strict.xml`).
- **Assets, Localization & Mobile Features Added:**
  - Generated 12 crisp PNG category product illustrations in `backend/public/images/` and added `no-store` cache headers on `/downloads/khushi-kirana-customer.apk`.
  - Expanded [`packages/shared/src/i18n/index.js`](packages/shared/src/i18n/index.js) across `hi`, `en`, `hi-Latn`, `gu` (`account`, `productDetails`, `subcategoryNames`, `retry`, `networkErrorTitle`, etc.).
  - Upgraded all screens in `mobile-customer` and `mobile-shopkeeper` (error + retry cards, offline auto-reconnect, vector icons, variant pickers, test online payments, barcode scanning, product edit, Digital Khata repayment, accounting P&L report, customer CRM).
- **Verified Post-Edit Results:**
  - `npm test --prefix backend`: **5/5 files, 32/32 passed (`13.65s`)**
  - `node tests/browser-e2e.mjs`: **18/18 passed**
  - `npm run build`: `frontend` (`1.48s`) + `admin-web` (`2.01s`) passed
  - `mobile-customer` & `mobile-shopkeeper` `tsc --noEmit` (`0` errors) + `3/3` runtime tests each
  - `node tests/native-android-smoke.mjs` (`adbReverseActive: false`): **PASS**; Shopkeeper login & Orders UI + pickup handover (`KK-20261201-7142`, stock `120000 -> 119500`) verified.
- **Preserved Business Details (`demo_preview` mode):**
  - `Khushi Kirana` (`खुशी किराना`) • Owner: `Anil Singh (Annu Heerapura)` • `+91 9329341756` • `Bhikampura Road, Opposite SBI Bank, Lahar, District Bhind, Madhya Pradesh – 477445` • `07:00 – 21:30` • Prep `20 mins` • Pickup ON, Delivery OFF.

## Next Immediate Step With Owner
1. Owner installs updated Customer APK (`http://192.168.31.242:5001/downloads/khushi-kirana-customer.apk`) on physical Android phone on the same Wi-Fi and verifies products, `"Oil"` search, Hindi UI, and Pickup Order flow.
2. Then proceed to **Real Inventory Setup** (verify actual kirana items, stock, rates, photos, optional GSTIN/holiday) before switching `inventoryMode` from `demo_preview` to `verified_live`.
