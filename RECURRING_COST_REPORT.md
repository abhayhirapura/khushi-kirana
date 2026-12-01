# Khushi Kirana — Free-Tier Cost Breakdown & Future Upgrade Options

This report documents the **₹0/month recurring cloud architecture** configured for initial client launch alongside future optional upgrades when business traffic grows.

---

## 1. Zero-Cost Live Production Infrastructure (`₹0 / month`, `₹0 / year`)

| Layer | Free Service Selected | Monthly Cost | Annual Cost | Official Free Limitations |
| :--- | :--- | :--- | :--- | :--- |
| **Customer Web Storefront** | Cloudflare Pages Free (`*.pages.dev`) | **₹0** | **₹0** | Commercial use permitted; unlimited bandwidth; auto HTTPS; 25 MiB/file asset limit. |
| **Private Shopkeeper Portal** | Cloudflare Pages Free (`*.pages.dev`) | **₹0** | **₹0** | Commercial use permitted; private subdomain + `noindex` headers. |
| **Node.js Backend API** | Render Free (`*.onrender.com`) | **₹0** | **₹0** | 750 hrs/mo; 512 MB RAM; **sleeps after 15 mins idle (~50s first-request cold start)**; ephemeral filesystem. |
| **Production Database** | MongoDB Atlas M0 Free (`ap-south-1`) | **₹0** | **₹0** | **512 MB** storage hard cap; 500 concurrent connections; 10 GB/7d transfer; no Atlas native backups. |
| **Persistent Product Images** | Cloudinary Free (No credit card) | **₹0** | **₹0** | **25 monthly credits** (~1 GB storage / 1 GB delivery / 1,000 transforms); pauses on exhaustion without surprise billing. |
| **Off-Site Encrypted Backups** | AES-256-GCM snapshots to Cloudinary Raw (`authenticated`) / Private GitHub Repo + Owner JSON Export | **₹0** | **₹0** | Covers all 18 collections including `PaymentTransaction`, `Refund`, `AuditLog`, `Order`, `KhataLedgerEntry`. |
| **APK Hosting & Distribution** | GitHub Releases (`APK_DOWNLOAD_URL`) | **₹0** | **₹0** | Free file hosting up to 2 GB/asset; avoids Google Play `$25` account fee during pilot. |
| **Customer & Shopkeeper Auth** | Free Phone/Email + Password + TOTP 2FA | **₹0** | **₹0** | Zero SMS charges (`OTP_PROVIDER=disabled`). WhatsApp uses ₹0 click-to-chat (`wa.me`). |
| **Payment Acceptance** | Cash at Pickup + Direct Merchant UPI (`upi_direct`) + Digital Khata | **₹0 (0% fee)** | **₹0** | Goes directly to shopkeeper's bank UPI; verified manually by bank/UPI app check. |
| **TOTAL LIVE FREE STACK** | *(Runs 24/7 with MacBook OFF)* | **₹0 / month** | **₹0 / year** | Subject to ~50s Render cold-start wakeup & M0 512 MB cap |

---

## 2. When to Upgrade (Future Optional Growth Path)

| Trigger Condition | Recommended Upgrade | Verified 2026 Cost | Benefit |
| :--- | :--- | :--- | :--- |
| Customers complain about ~50s cold-start wait on Render Free | Upgrade Render API to **Starter** (`render.yaml` plan) | **$7.00/mo (~₹595/mo)** (~₹7,140/yr) | Always-on API with zero sleep/cold-start delay. |
| Database approaches ~400 MB / >40,000 historical orders | Upgrade Atlas M0 to **Atlas Flex** | **~$8–$15/mo (~₹680–₹1,275/mo)** | Up to 5 GB storage + MongoDB native daily cloud snapshots. |
| Store wants automated SMS OTP instead of Password Sign-In | **TRAI DLT Registration** + **MSG91 India** | **₹3,540–₹5,900 one-time** + **~₹0.25/SMS + 18% GST** | Automatic mobile OTP delivery on login. |
| Store wants Play Store listing instead of direct APK link | **Google Play Console** | **$25 (~₹2,125) one-time lifetime** | Public Play Store install button. |
| Store wants credit cards / automatic online UPI gateway verification | **Razorpay Live KYC** | **2% + 18% GST (~2.36%) per txn** (₹0 AMC) | Automated payment webhooks; T+2 bank settlement. |
