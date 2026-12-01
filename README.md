# Khushi Kirana — Grocery E-Commerce & Automated Kirana Management Ecosystem

**“घर से ऑर्डर करें, दुकान से तुरंत सामान लें।”**  
**“Order Online. Pick Up. No Waiting.”**

Khushi Kirana is a production-engineered, pickup-first kirana e-commerce platform and automated store management suite designed for village, rural, and neighborhood kirana businesses.

## Workspace Modules
- `packages/shared/` — Prohibited-product policy engine, canonical kirana taxonomy, 4-language i18n (`hi`, `en`, `hi-Latn`, `gu`), multilingual fuzzy search, integer paise & base-unit math, order state machine, TypeScript `.d.ts` definitions.
- `backend/` — Node.js + Express + MongoDB + Mongoose + Socket.IO + SSE (`/api/events/stream`) + Compression + OpenAPI (`/api/docs`) API with mobile OTP & 2FA auth, atomic shared loose-inventory deduction, Sharp WebP product image optimization, Razorpay payments + webhooks + refunds, universal invoice/kachha bill scanner (`exceljs`, PDF, Tesseract + Sharp preprocessing, configurable Gemini/OpenAI multimodal adapter), automated pricing engine, POS billing, append-only Digital Khata, accounting/P&L, and grounded AI assistants.
- `frontend/` — Accessible green & white Customer Web App (code-split Vite SPA, zero admin routes/prices, mobile bottom nav, sticky basket bar, large text & data-saver modes, voice search & spoken status, 1-tap Call/WhatsApp, pickup-first checkout with slot rescheduling, partial fulfilment decisions, downloadable HTML invoices, and conditional home delivery).
- `admin-web/` — Completely separate Private Shopkeeper Dashboard & POS Web App (Simple & Advanced modes, 4-language switcher, SSE live order sync, instant delivery ON/OFF toggle, packing checklist & pickup reminders, WebP camera/gallery product photo upload, invoice scanner, pricing rules, Khata, CRM, P&L).
- `mobile-customer/` & `mobile-shopkeeper/` — Native React Native + Expo + TypeScript mobile apps with monorepo `metro.config.js` resolution, EAS Android APK/AAB and iOS build configurations, and Android Hermes `.hbc` bundle export verification.

## Quick Verification
```bash
MONGODB_URI=mongodb://127.0.0.1:27017/khushi node backend/src/seeder.js --with-demo-accounts
npm test --prefix backend
node tests/browser-e2e.mjs
npm run build --prefix frontend && npm run build --prefix admin-web
npm run typecheck --prefix mobile-customer && npm test --prefix mobile-customer
npm run typecheck --prefix mobile-shopkeeper && npm test --prefix mobile-shopkeeper
```
See [`PHASE_6_REPORT.md`](PHASE_6_REPORT.md), [`INTEGRATIONS_GUIDE.md`](INTEGRATIONS_GUIDE.md), [`PILOT_TESTING_GUIDE_HI.md`](PILOT_TESTING_GUIDE_HI.md), [`PHASE_5_REPORT.md`](PHASE_5_REPORT.md), [`BUSINESS_SETUP_GUIDE.md`](BUSINESS_SETUP_GUIDE.md), [`PRODUCTION_LAUNCH_CHECKLIST.md`](PRODUCTION_LAUNCH_CHECKLIST.md), [`FEATURE_CHECKLIST.md`](FEATURE_CHECKLIST.md), [`TEST_REPORT.md`](TEST_REPORT.md), [`SECURITY_REPORT.md`](SECURITY_REPORT.md), [`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md), and [`CONTINUATION.md`](CONTINUATION.md) for full details.
