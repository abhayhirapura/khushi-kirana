# Khushi Kirana — External Integrations & Low-Cost Configuration Guide

Keep paid APIs strictly optional during early pilot operations. All secrets MUST live in `backend/.env` or hosting provider secrets (Render/Cloudflare/Atlas) — **NEVER** in `frontend/`, `admin-web/`, mobile apps, or Git.

---

## 1. Online Payments (Razorpay)
- **Account Needed:** Business PAN, Bank Account, GSTIN (or Proprietor Declaration for Kirana/Grocery MCC) at `https://dashboard.razorpay.com`.
- **Step 1 (Sandbox Verification):** Generate **Test Mode Keys** (`rzp_test_...` + secret), set `PAYMENT_MODE=test`, and configure webhook `/api/payments/webhooks/razorpay` in Razorpay Sandbox. Test UPI intent, Google Pay, PhonePe, Paytm UPI, Netbanking, and partial refunds end-to-end.
- **Step 2 (Live Activation — Requires Explicit Owner Approval):** Complete Razorpay KYC, switch to **Live Keys** (`rzp_live_...`), set `PAYMENT_MODE=live`, set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` in `backend/.env`, and restart API.
- **Zero-Cost Alternative:** Keep `PAYMENT_MODE=test` disabled on live or rely strictly on **Cash / Shop Counter UPI QR (`pay_at_store`)** and **Approved Digital Khata** (₹0 TDR fees!).

## 2. Production SMS OTP Delivery (TRAI DLT Compliant)
- **Why External Provider is Required in India:** TRAI DLT rules mandate registered Principal Entity ID + Header + OTP SMS Template before Indian telecom carriers deliver automated SMS OTPs.
- **Affordable Providers:** **MSG91** (~₹0.18–₹0.25/SMS) or **Fast2SMS DLT** or **Twilio India**.
- **Configuration (`backend/.env`):**
  - `OTP_PROVIDER=msg91`
  - `MSG91_AUTH_KEY=<secret>`
  - `MSG91_TEMPLATE_ID=<approved_dlt_template_id>`
- **Security Built-In:** `smsProviderAdapter.js` automatically fails closed (`503`) if `NODE_ENV=production` lacks `MSG91` or `Twilio` credentials and suppresses `devOtp` / `testOtp` from all API responses.

## 3. Invoice OCR & Handwriting AI (Gemini / OpenAI)
- **Built-In Free Engine (Default):** `AI_PROVIDER=deterministic` uses local Sharp image preprocessing + Tesseract OCR (`eng` + `hin`) + ExcelJS + PDF parsing at **₹0/month**.
- **Optional Multimodal Upgrade for Difficult Handwriting:**
  - Create a Google AI Studio key (`https://aistudio.google.com`) for **Gemini 2.0 Flash** (lowest cost/free tier available) OR OpenAI (`gpt-4o-mini`).
  - Set `AI_PROVIDER=gemini`, `GEMINI_API_KEY=<secret>`, `AI_MODEL=gemini-2.0-flash`, `AI_DAILY_LIMIT=250` in `backend/.env`.
- **Zero-Cost Alternative:** Shopkeeper always confirms extracted lines, or enters purchases directly via voice / manual purchase entry in `admin-web`.

## 4. WhatsApp Notifications
- **Click-to-Chat Deep Links (Built-In, ₹0/month):** Uses `https://wa.me/919329341756?text=...` across Customer Website, Product Detail, Order Tracking, Checkout, and Android app. Customer initiates chat manually; zero API fee and zero spam.
- **Optional Meta WhatsApp Cloud API (Free 1,000 service conversations/month):** Configure `WHATSAPP_CLOUD_TOKEN` & `WHATSAPP_PHONE_NUMBER_ID` in `backend/.env` when approved under Meta Business Manager.

## 5. Android Push Notifications
- **Implemented:** `expo-notifications` plugin & `POST_NOTIFICATIONS` permission configured in both Android apps; SSE real-time stream (`/api/events/stream`) delivers instant web alerts (`notificationService.js`).
- **For Background Killed-App Push Delivery in Production:** Create a free Firebase project (`firebase.google.com`), download `google-services.json` (Customer & Shopkeeper package IDs), configure FCM HTTP v1 credentials in Expo EAS (`eas credentials`), and rebuild `.aab`/`.apk`.

## 6. Persistent Image Storage (Cloudinary / Render Disk)
- **Recommended Free/Low-Cost Setup:** Create a free **Cloudinary** account (`25 credits/month`, ample for 2,000+ compressed `< 40 KB` WebP kirana photos) and set `CLOUDINARY_URL=cloudinary://<apiKey>:<apiSecret>@<cloudName>` in `backend/.env`.
- `mediaService.js` automatically signs, uploads WebP + thumbnail buffers to Cloudinary over HTTPS, and falls back safely to `UPLOAD_DIR` persistent disk (`/var/data/uploads`) if Cloudinary is unreachable.
