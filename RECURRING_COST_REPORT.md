# Khushi Kirana — Verified Recurring & Launch Cost Report (2026)

This breakdown separates **$0 Local LAN Pilot costs** from **24/7 Cloud Hosting & External Vendor costs** verified against 2026 provider pricing plans (USD conversions shown at an illustrative ~₹85/USD rate; confirm final INR tax/FX charges on vendor billing checkout).

---

## 1. Mode A — Local Shop Computer / LAN Only (₹0 / month)
- Runs on store computer/MacBook via `npm run dev:lan` with local MongoDB & sideloaded APKs (`khushi-kirana-customer.apk`, `khushi-kirana-shopkeeper.apk`).
- Direct Merchant UPI (`upi_direct`) + Counter Cash + Manual WhatsApp Click-to-Chat: **₹0 transaction fee**.
- **Monthly Total:** **₹0 / month** (**₹0 / year**). *(Limitation: only reachable when shop computer is switched on.)*

---

## 2. Mode B — Always-On Cloud Pilot (Works 24/7 Even When MacBook Is Switched Off)

*Recommended most affordable reliable production setup:*

| Service | Provider & Plan (Verified 2026) | Monthly Cost | Annual Cost | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Customer Web + Admin Portal** | **Cloudflare Pages Free Tier** | **$0 (~₹0)** | **₹0** | Explicit commercial use permitted, unlimited bandwidth, auto SSL. *(Vercel Hobby restricts commercial use; Netlify Free pauses after 300 monthly credits).* |
| **MongoDB Database** | **MongoDB Atlas M0 Free** (512 MB) | **$0 (~₹0)** | **₹0** | Sufficient for initial catalog + ~25,000+ orders before upgrading to Atlas Flex. |
| **Backend API (24/7 Always-On)** | **Render Starter** (0.5 CPU / 512 MB, Hobby Workspace $0) | **$7.00 (~₹595)** | **~₹7,140** | Never sleeps; supports WebSockets/SSE & scheduled automated backups. |
| **Persistent Image & Backup Disk** | **Render Persistent Disk** (2 GB @ $0.25/GB/mo) | **$0.50 (~₹43)** | **~₹510** | Stores compressed WebP product photos + daily JSON DB backups across deploys. |
| **Custom Domain (`.in`)** | Registrar (e.g. Cloudflare / BigRock / Namecheap `.in`) | ~₹67–₹83 | **₹800–₹1,000** | e.g., `khushikirana.in` + `portal.khushikirana.in` + `api.khushikirana.in`. |
| **Direct Merchant UPI Checkout** | Built-in `upi_direct` (`upi://pay`) | **₹0 (0% fee)** | **₹0** | Payments land directly in shopkeeper bank account with manual UTR check. |
| **Monitoring** | UptimeRobot / BetterStack Free Tier | **₹0** | **₹0** | Checks `/api/v1/health` (`db: "connected"`). |
| **ESTIMATED MODE B TOTAL** | | **~₹705–₹720 / month** | **~₹8,450–₹8,650 / year** | Always online 24/7 with zero server maintenance! |

---

## 3. Mode C — Commercial Growth & Optional External Add-Ons (As Store Scales)

| Optional Upgrade / Add-On | Provider & Verified 2026 Terms | One-Time Cost | Recurring Monthly / Annual |
| :--- | :--- | :--- | :--- |
| **Database Growth Upgrade** *(when >400 MB or heavy traffic)* | **MongoDB Atlas Flex** (replaces retired M2/M5; $0.011/hr capped $8–$30/mo, 5 GB + backups) | ₹0 | **~$8–$15/mo (~₹680–₹1,275/mo)** / **~₹8,160–₹15,300/yr** |
| **Off-Site Object Storage** | **Cloudflare R2 Free Tier** (10 GB/mo, 1M writes, 10M reads, $0 egress) | ₹0 | **$0 / mo** *(within free quota)* |
| **Automated Customer OTP SMS** | **TRAI DLT PE Registration** (~₹5,900 GST incl. on Jio/Airtel/Vi; ~₹3,540 BSNL) + **MSG91 India OTP** (~₹0.25/SMS + 18% GST at 5k slab) | **~₹3,540–₹5,900 one-time** | **~₹295/mo (~₹3,540/yr)** for ~1,000 OTP SMS/month |
| **Google Play Store Listing** | **Google Play Developer Account** (optional; website APK download is ₹0) | **$25 (~₹2,125) one-time lifetime** | **₹0 / year** (0% fee on free apps with no digital IAP) |
| **Online Card / Auto-UPI Gateway** *(Optional)* | **Razorpay India Standard Plan** (`₹0` setup, `₹0` AMC) | ₹0 | **2% + 18% GST (~2.36%)** per Razorpay transaction only |
| **AI Invoice OCR Boost** *(Optional)* | Google Gemini API (built-in local Tesseract Hindi/English OCR works at ₹0) | ₹0 | **₹0 – ₹300/mo** (pay-as-you-go if enabled) |

### Summary Recommendation for Anil Singh
Start on **Mode B (~₹720/month or ~₹8,650/year)** with **Direct Merchant UPI (0% fee)** and **Store Pickup ON / Delivery OFF**, adding DLT/MSG91 (~₹3,540–₹5,900 one-time + ~₹295/mo) only when ready to replace manual/password customer logins with automated SMS OTPs in production.
