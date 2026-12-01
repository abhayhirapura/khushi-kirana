# Khushi Kirana — Grocery E-Commerce & Automated Kirana Management Ecosystem

**“घर से ऑर्डर करें, दुकान से तुरंत सामान लें।”**  
**“Order Online. Pick Up. No Waiting.”**

Khushi Kirana is a production-oriented, pickup-first kirana e-commerce platform and automated store management suite built for village, rural, and neighborhood kirana businesses.

## Workspace Modules
- `packages/shared/` — Prohibited-product policy engine, canonical kirana taxonomy, 4-language i18n (`hi`, `en`, `hi-Latn`, `gu`), multilingual fuzzy search, integer paise & base-unit math, order state machine.
- `backend/` — Node.js + Express + MongoDB + Mongoose + Socket.IO + OpenAPI (`/api/docs`) API with mobile OTP & 2FA auth, atomic shared loose-inventory deduction, Razorpay payments + webhooks + refunds, universal invoice/kachha bill scanner, automated pricing engine, POS billing, append-only Digital Khata, accounting/P&L, and AI assistants.
- `frontend/` — Accessible green & white Customer Web App (zero admin UI/routes, large text & data-saver modes, voice search, AI shopping helper, pickup-first checkout with QR/OTP, conditional delivery).
- `admin-web/` — Completely separate Private Shopkeeper Dashboard & POS Web App (Simple & Advanced modes, instant delivery ON/OFF toggle, packing checklist, OTP/QR pickup handover, invoice scanner, pricing rules, Khata, CRM, P&L).
- `mobile-customer/` & `mobile-shopkeeper/` — Native React Native + Expo + TypeScript mobile apps with EAS Android APK/AAB and iOS build configurations.

## Quick Verification
```bash
npm test --prefix backend
npm run build --prefix frontend
npm run build --prefix admin-web
```
See `PROJECT_REQUIREMENTS.md`, `ARCHITECTURE.md`, `FEATURE_CHECKLIST.md`, `TEST_REPORT.md`, `SECURITY_REPORT.md`, and `DEPLOYMENT_GUIDE.md` for full details.
