# Khushi Kirana — Deployment Guide

## 1. Local Development
```bash
# Ensure local MongoDB 7.0 is running on 127.0.0.1:27017
npm run install:all
MONGODB_URI=mongodb://127.0.0.1:27017/khushi node backend/src/seeder.js --with-demo-accounts
npm run dev
```
- Customer Web: `http://localhost:5173`
- Private Shopkeeper Portal: `http://localhost:5174`
- Backend API & OpenAPI Docs: `http://localhost:5001/api/docs`

## 2. Production Deployment Architecture
Deploy the three web/API surfaces independently:
1. **Backend API (`backend/`)** on Render / Railway / Cloud Run / VPS behind HTTPS:
   - Start command: `node backend/src/server.js`
   - Required env vars: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (64+ char random hex), `ADMIN_BOOTSTRAP_SECRET`, `CUSTOMER_APP_ORIGINS=https://khushikirana.com`, `ADMIN_APP_ORIGINS=https://admin.khushikirana.com`, `PAYMENT_MODE=live`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
2. **Customer Web (`frontend/`)** on Netlify/Vercel/Cloudflare Pages (`khushikirana.com`):
   - Build command: `npm install --legacy-peer-deps && npm run build`
   - Publish directory: `frontend/dist`
   - Env: `VITE_API_URL=https://api.khushikirana.com/api/v1`, `VITE_RAZORPAY_KEY_ID=...`
3. **Private Shopkeeper Dashboard (`admin-web/`)** on a separate private domain (`admin.khushikirana.com`) with optional IP allowlist / Cloudflare Access:
   - Build command: `npm install --legacy-peer-deps && npm run build`
   - Publish directory: `admin-web/dist`
   - Env: `VITE_API_URL=https://api.khushikirana.com/api/v1`

## 3. Mobile App Builds (Android APK / AAB & iOS IPA)
Using Expo EAS (`eas.json` and monorepo `metro.config.js` are pre-configured in `mobile-customer/` and `mobile-shopkeeper/`):
```bash
# Verified Metro JS / Hermes bundle export (works offline without JDK)
cd mobile-customer && npx expo export --platform android --output-dir /tmp/kk-cust-android-export
cd ../mobile-shopkeeper && npx expo export --platform android --output-dir /tmp/kk-shop-android-export

# Local native Android APK compilation on macOS requires JDK 17 (for Expo SDK 52 / RN 0.76)
brew install openjdk@17

# Cloud/Signed EAS builds:
npm install -g eas-cli
eas login

# Customer Android APK (direct test/installable) & Play Store AAB
cd mobile-customer
eas build --platform android --profile preview-apk
eas build --platform android --profile production
eas build --platform ios --profile production

# Private Shopkeeper App (Internal distribution only)
cd ../mobile-shopkeeper
eas build --platform android --profile internal-apk
```
> **Note**: Generating installable Android APKs/AABs and iOS IPAs requires an Expo account, Google Play Console account (for AAB publishing), and Apple Developer Program account + provisioning certificates (for iOS). Once a signed APK is hosted, set `APK_DOWNLOAD_URL` in backend env / StoreSettings to surface the download link on the customer website.
