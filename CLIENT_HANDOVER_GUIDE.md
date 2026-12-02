# Khushi Kirana — Client Handover Guide (Developer to Store Owner)

This guide defines every concrete step to hand over **Khushi Kirana** cleanly from the developer to **Anil Singh (Annu Heerapura)** so the shopkeeper owns and operates the system independently without developer dependency.

---

## 1. Store Configuration Currently Pre-Loaded (Verified)
- **Shop Name:** Khushi Kirana (`खुशी किराना`)
- **Owner:** Anil Singh (Annu Heerapura)
- **Phone & WhatsApp:** `+91 9329341756`
- **Address:** Bhikampura Road, Opposite SBI Bank, Lahar, District Bhind, Madhya Pradesh – 477445, India
- **Timings:** `07:00 AM` to `09:30 PM` • **Pickup Prep:** `20 minutes`
- **Modes:** Store Pickup **ENABLED** • Home Delivery **DISABLED** (toggle anytime in portal) • Inventory Mode **`demo_preview`**

---

## 2. Handover Checklist (Complete Together at Shop)

### Step A — Owner Access, Credentials & Recovery Setup
1. Sign in to the **Private Shopkeeper Portal** (`admin-web` or Shopkeeper Android App) using the Owner account.
2. **Immediately rotate initial owner password** (or verify Owner Recovery OTP flow via your registered mobile/email).
3. Enable **2FA (Authenticator App / TOTP)** in **Owner & Business Tools -> AI Assistant / Security (or Ops)** so no stolen password can access financial controls.
4. Create separate restricted logins for employees under **Staff RBAC** (`cashier` or `staff` role — never give the `'owner'` password to employees):
   - Cashiers/Staff can pack orders, verify pickup OTPs, bill POS, and check Khata.
   - Only **Owner** can change Merchant UPI ID, view/create staff, export/restore backups, override POS prices, or switch from Sample to Live Inventory.

### Step B — Verify Exact Store Details & Google Maps Pin
1. Open **Owner & Business Tools -> Store Settings & UPI**.
2. Stand at the shop counter on Bhikampura Road (Opposite SBI Bank, Lahar) and copy the exact Google Maps link from your phone into **Google Maps URL**, then click **Test Maps Link** and **Save Store Settings**.
3. If your business is GST registered, enter your official **GSTIN**. Otherwise leave blank (counter receipts automatically print as `RETAIL ESTIMATE / CASH MEMO (NON-GST)`).

### Step C — Configure Direct Merchant UPI (Zero-Fee)
1. In **Setup Wizard -> 4. GST, Merchant UPI & Payments** OR **Store Settings & UPI -> Owner Payment & Direct Merchant UPI Settings**:
   - Enter your actual bank-linked UPI VPA (e.g., from PhonePe Business / Google Pay Business / Paytm Business / SBI Merchant).
   - Enter Payee Name (`Khushi Kirana` or legal bank name).
   - Optionally enter or upload your Merchant Static QR image URL in **Store Settings & UPI**.
   - Tick **Enable Direct Merchant UPI Checkout** and click **Save Payment Settings**.
2. Place a ₹1 real pilot test order from a test customer phone to confirm `upi://pay?...` opens your UPI app, stays **Pending** until you check your bank app, and becomes **Paid** only after you click **Confirm UPI Received**.

### Step D — Replace Demo Prices/Stock with Real Shop Inventory
1. Follow **`REAL_INVENTORY_SETUP_GUIDE_HI.md`**:
   - Scan/enter real wholesale invoices OR update stock & selling prices item-by-item using **Products / Stock**.
   - Mark verified items as **Verified Real**.
   - Only when real shelves/prices are verified, use **Setup Wizard -> Transition to Verified Live** (optionally archiving unverified sample items).

### Step E — Install Android Apps & Bookmark Portals
1. Keep **Khushi Kirana Customer** (`artifacts/prod-apk/khushi-kirana-customer-prod.apk`) private until final owner approval; then publish/share only after owner sign-off.
2. Install **Khushi Kirana Shopkeeper (Private)** (`artifacts/prod-apk/khushi-kirana-shopkeeper-prod.apk`) on the owner's phone only (never publish publicly).
3. Bookmark the live **Customer Storefront** (`https://khushi-kirana-shop.pages.dev`) and **Private Shopkeeper Portal** (`https://khushi-kirana-portal.pages.dev`). Public legal URLs are live at `/privacy` and `/terms`.
   - **Customer Auth & Anti-Abuse Live Config (`store-config`):**
     - **Email OTP & Password Reset:** Brevo Free HTTP API (verified sender `chhotuhirapura@gmail.com`).
     - **Continue with Google:** Published **External (`In production`)** in Google Cloud project `khushi-kirana` (`GOOGLE_WEB_CLIENT_ID`: `185219895094-8g3j25d6p09si9timnk6k4jt53e7o1dm.apps.googleusercontent.com`; `GOOGLE_ANDROID_CLIENT_ID`: `185219895094-h2k9tpgmiijq48vsf6u6klhedino2iil.apps.googleusercontent.com`).
     - **Bot Protection:** Cloudflare Turnstile widget (`0x4AAAAAAGcQVgQLkfiY1GA-`) on web + single-use cryptographic challenge on Android.
     - *(Note: Backend API `https://khushi-kirana-api.onrender.com` runs on Render Free tier and wakes up in ~50s after 15 minutes of inactivity; SMS OTP remains disabled until TRAI DLT + SMS gateway are budgeted.)*

### Step F — Daily Closing & Backup Drill (10-Minute Training)
1. Practice **Daily Closing** in `Today's Sales & Closing -> Load Today's Closing Summary`, enter drawer cash count, and click **Close & Audit Day**.
2. Click **Save Server Snapshot** & **Full Backup JSON** once a week (plus automated daily snapshots stored on server) and keep a copy on Google Drive / USB pendrive.

---

## 3. What Remains Controlled Outside Software Code
- Domain name purchase, cloud hosting billing, and SSL certificate renewal (if deploying outside shop LAN).
- Live SMS/WhatsApp provider account (MSG91 / Fast2SMS) if automated OTP/WhatsApp templates are desired instead of manual WhatsApp links.
- Live Razorpay KYC (only needed if you want credit/debit card or auto-verified gateway payments at ~2% MDR; **Direct Merchant UPI already works at 0% gateway fee**).
