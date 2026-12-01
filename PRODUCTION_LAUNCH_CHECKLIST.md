# Khushi Kirana — Production Launch & Go-Live Checklist

Use this verification checklist before opening Khushi Kirana to real customers beyond the controlled local/Wi-Fi pilot.

## 1. Store Configuration & Real Catalog Readiness
- [ ] Complete all 5 steps in **Admin Portal → Setup Wizard** (`ownerName`, shop address, village/town, district, state, 6-digit PIN, nearby landmark, Google Maps URL, timings, weekly holiday).
- [ ] Verify contact links (`+91 9329341756`, Call `tel:+919329341756`, WhatsApp `https://wa.me/919329341756`) from customer web & mobile app.
- [ ] Audit real shop inventory: verify actual stock quantities, units, purchase costs, selling prices, printed MRPs, and real camera photographs.
- [ ] Click **"Publish Only Verified Real Items"** (`inventoryMode: 'verified_live'`) so unverified sample seed items are archived and hidden from customers.
- [ ] Confirm Home Delivery setting matches operations (keep `OFF` for Store Pickup Only; configure `serviceablePincodes`, fee, free threshold if `ON`).

## 2. Security, Auth & Secrets (Never Commit to Git)
- [ ] Provision managed **MongoDB Atlas** cluster with automated daily backups + point-in-time recovery.
- [ ] Set production `backend/.env` using `backend/.env.production.example`:
  - [ ] Strong 48+ byte random `JWT_SECRET` (do NOT reuse dev secret).
  - [ ] Strong one-time `ADMIN_BOOTSTRAP_SECRET` (remove or rotate after owner bootstrap).
  - [ ] Exact HTTPS `CUSTOMER_APP_ORIGINS` and `ADMIN_APP_ORIGINS` (separate domains/subdomains).
  - [ ] Enable **TOTP 2FA** (`Admin Portal → Auto-Pilot & 2FA`) for the Owner account and store backup recovery codes offline.
- [ ] Confirm `NODE_ENV=production` suppresses `devOtp` / `testOtp` and enforces strict CORS + Helmet + rate limits.

## 3. External Live Integrations (Blocked Until Keys Added)
- [ ] **Razorpay Live Payments (Requires Explicit Owner Authorization):**
  - Complete merchant KYC, generate Live Key ID & Secret + Webhook Secret.
  - Run `PAYMENT_MODE=test` sandbox check with live/sandbox keys first; activate `PAYMENT_MODE=live` ONLY when owner explicitly signs off.
- [ ] **SMS OTP & Transactional Alerts:**
  - Complete **TRAI DLT** entity & template registration (India requirement for transactional SMS).
  - Configure `OTP_PROVIDER=msg91` (or `twilio`) with valid keys; verify 6-digit OTP arrives cleanly on physical Jio/Airtel/BSNL phones.
- [ ] **Multimodal AI Invoice OCR (Optional — Local OCR Already Works Free):**
  - Set `AI_PROVIDER=gemini` or `openai` + API key + `AI_DAILY_LIMIT` cost cap if external handwriting AI is desired.
- [ ] **Persistent Media Storage (Cloudinary):**
  - Configure `CLOUDINARY_URL` so uploaded WebP product photos and invoice scans survive server restarts/redeploys.

## 4. Production Android Signing & Distribution
- [ ] Generate private RSA-2048 release keystores (`keytool`) for `com.khushikirana.customer` and `com.khushikirana.shopkeeper` and back them up securely offline.
- [ ] Create gitignored `mobile-customer/android/keystore.properties` and `mobile-shopkeeper/android/keystore.properties` from `.example` templates.
- [ ] Rebuild signed `.apk` (direct download / Shopkeeper private install) and `.aab` (Google Play Console) using `PROD_API_URL=https://khushi-kirana-api.onrender.com/api/v1 ./scripts/build-prod-android.sh`.
- [ ] Note for pilot testers moving from debug-signed APK to release-signed APK: users must **uninstall the debug-signed test APK first** before installing the production-signed APK due to Android signature mismatch protection.
- [ ] Keep `khushi-kirana-shopkeeper.apk` strictly private (never upload to Google Play public store or customer website downloads).

## 5. Human Pilot & Disaster Recovery Verification
- [ ] Run end-to-end backup export (`GET /api/admin/backup/export`) and verify restore in staging DB before launch.
- [ ] Observe 3–5 real village customers and the non-technical shopkeeper completing an order from browsing to QR/OTP handover using a physical Android smartphone without assistance.
