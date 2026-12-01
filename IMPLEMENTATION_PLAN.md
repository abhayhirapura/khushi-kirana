# Khushi Kirana — Implementation Plan

- [x] **Step 1**: Audit existing repo, branch (`dev/production-upgrade`), create requirements, architecture, plan, checklist, continuation docs.
- [x] **Step 2**: Build `packages/shared` (prohibited item policy, allowed kirana taxonomy, 4-language i18n `hi`/`en`/`hi-Latn`/`gu`, multilingual search & transliteration, paise & base-unit math, order state machine).
- [x] **Step 3**: Upgrade `backend` core (env security, Helmet/CORS/rate-limit/sanitize, User/Staff/2FA/OTP auth, Product/Variant/Batch/StockMovement/Reservation schemas, StoreSettings, Supplier/Invoice/PricingRule/PriceHistory, Khata/POS/Expense/AuditLog/Notification schemas, 729-variant valid kirana catalog seeder).
- [x] **Step 4**: Implement `backend` business services & routes (Pickup-first orders + optional delivery controls, atomic stock reservations & concurrency protection, Razorpay + webhooks + refunds, Digital Khata append-only ledger, POS billing + offline sync, Accounting & P&L + exports, Socket.IO real-time, OpenAPI `/api/docs`).
- [x] **Step 5**: Implement `backend` AI & automation services (Universal invoice & kachha bill scanner + exception queue + rollback, voice purchase entry, auto-categorizer, automated pricing engine, customer AI shopping assistant, shopkeeper AI business assistant, Auto-Pilot toggles).
- [x] **Step 6**: Rebuild `frontend` (Customer Web App) & create separate `admin-web` (Private Shopkeeper Dashboard + POS) — both production builds verified.
- [x] **Step 7**: Build genuine React Native + Expo + TypeScript mobile apps (`mobile-customer`, `mobile-shopkeeper`) with EAS build configs.
- [x] **Step 8**: Write & run comprehensive automated tests (Vitest + Supertest + real MongoDB 7.0: 19/19 passed), CI/CD workflows, security report, deployment guide, and final verification report.
