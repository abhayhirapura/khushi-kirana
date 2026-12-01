# Khushi Kirana — Honest Recurring Cost Report (Pilot vs Live Scale)

This report separates **0-rupee local LAN / Pilot costs** from **optional cloud hosting & external API vendor costs**.

> **Note:** Cloud provider tiers, SMS rates, and payment gateway fees below are **illustrative market rates** based on standard public pricing plans (exact live billing must be confirmed directly on each vendor's checkout dashboard before purchasing).

---

## 1. Option A — Zero-Cost Local LAN Shop Setup (Current Pilot Stage)
- **Customer Web, Shopkeeper Portal, API & MongoDB** running on shop/developer computer over Wi-Fi (`dev:lan`), plus Direct Sideloaded Android APKs (`artifacts/apk/`).
- **Direct Merchant UPI (`upi://pay`)**: **₹0 transaction fee** (0% MDR).
- **Monthly Software Infra Cost:** **₹0 / month** (uses existing computer, Wi-Fi router, and merchant bank UPI).

---

## 2. Option B — Affordable Public Cloud Pilot (~₹0 to ₹1,200 / month)
Suitable when customers order from anywhere in **Lahar & nearby villages** over 4G/5G:

| Service | Tier | Estimated Cost | Purpose |
| :--- | :--- | :--- | :--- |
| **Customer & Admin Web** (Vercel / Netlify) | Free Hobby/Starter Tier | **₹0 / mo** | HTTPS frontend hosting + custom domain SSL |
| **MongoDB Atlas** | M0 Free Shared (512 MB) | **₹0 / mo** | Holds ~5,000+ products & tens of thousands of orders |
| **Backend API Hosting** (Render / Railway / Low-cost VPS) | Free (cold-start) OR Paid Always-On ($5–$7/mo + disk) | **₹0 – ₹750 / mo** | Express API, SSE real-time updates, persistent uploads disk |
| **Domain Name** (`.in` or `.com`) | Annual registration | **₹600 – ₹1,000 / yr** (~₹80/mo) | e.g., `khushikirana.in` |
| **Direct Merchant UPI Checkout** | Built-in `upi_direct` | **₹0** | Customers pay straight to owner bank UPI |
| **Total Estimated Cloud Pilot** | | **~₹80 – ₹850 / month** | Zero downtime recommended via ~$6 VPS/Render Starter |

---

## 3. Option C — Growing Store + Automated SMS & Play Store (~₹1,500 to ₹4,500 / month)

| Add-On Component | Pricing Model (Illustrative) | Estimated Cost | When Needed |
| :--- | :--- | :--- | :--- |
| **MongoDB Atlas M2 / VPS Upgrade** | Managed RAM/Storage | ₹800 – ₹1,500 / mo | >50,000 invoices/orders or heavy traffic |
| **Render Persistent Disk / Cloudflare R2** | Storage + Zero Egress (R2 10GB free) | ₹0 – ₹450 / mo | Hundreds of HD product photos & scanned supplier invoices |
| **Google Play Console Account** | One-time developer fee | **$25 (~₹2,100) one-time** | Only if publishing Customer App on Google Play Store (otherwise free APK download works) |
| **Transactional SMS / DLT OTP** (MSG91 / Fast2SMS) | ~₹0.15–₹0.25 per SMS + DLT reg | ₹200 – ₹600 / mo (plus DLT ~₹5,900 one-time Govt/Telecom fee) | Automatic SMS OTPs in production (WhatsApp click-to-chat remains ₹0) |
| **Razorpay Gateway** (Optional) | ~2% + GST per card/online txn | Pay-per-use only on Razorpay txns | Only if customers require Credit/Debit cards or instant auto-verified payment |
| **Gemini AI API** (Optional) | Free quota or pay-as-you-go tokens | ₹0 – ₹300 / mo | Local Tesseract OCR + deterministic assistant already work at ₹0 |
