# Khushi Kirana — Phase 2 Deep Audit & Requirements Gap Report

**Audit Date:** 2026-12-01  
**Branch:** `dev/production-upgrade`  
**Methodology:** Direct source-code inspection of `packages/shared`, `backend`, `frontend`, `admin-web`, `mobile-customer`, `mobile-shopkeeper`, and live execution checks.

---

## Summary Classification Table

| Requirement Area | Initial Phase 2 Audit Status | Exact Gap Found in Code | Phase 2 Action Plan |
|---|---|---|---|
| **Prohibited Product Enforcement** | Fully implemented and tested | Enforced in `packages/shared`, DB `pre('validate')`, API, seeder. Verified with 19 Vitest assertions. | Expand audit to 100% of 729 seed variants + image verification. |
| **Product Catalog (500–1000+ Variants)** | Partially implemented | 157 products (729 variants) seeded, but relies on external Unsplash URLs (untested in live browser) and needs clear customer-visible `Demo / Sample Catalog` separation + broader local varieties. | Verify/replace image loading with reliable self-hosted SVG/PNG fallback + expand local kirana varieties & `isSampleInventory` badge. |
| **Multilingual UI (`hi`, `en`, `hi-Latn`, `gu`)** | Partially implemented | Dictionary existed in `packages/shared`, but `Home.jsx`, `Checkout.jsx`, `Cart.jsx`, `OrderTracking.jsx`, `Profile.jsx`, `ProductDetail.jsx` still had hardcoded English labels. | Expand shared i18n dictionary and translate all customer UI strings across all 4 languages. |
| **Village-Friendly UI & Mobile Viewports** | Implemented but untested | Never tested in a real browser at `320px–768px` or desktop; potential overflow or small controls unchecked. | Run real Playwright Chromium tests across `320, 360, 375, 390, 414, 768, 1280px`, capture screenshots, fix any overflow/contrast issues. |
| **Pickup-First & Optional Delivery** | Partially implemented | Core pickup & delivery toggle tested via API; missing **Partial Fulfilment with Customer Approval**, **Pickup Reminders**, and **Downloadable GST/Retail Invoice**. | Implement partial fulfilment workflow, invoice endpoint, and full browser E2E test. |
| **AI Invoice & Kachha Bill Scanner** | Partially implemented | Uses deterministic parser + `tesseract.js`; lacks Devanagari/Gujarati numeral normalization (`०-९`, `૦-૯`), PDF parsing, and real configurable Gemini/OpenAI multimodal adapter despite env vars existing. | Build `aiProviderAdapter.js` (Gemini/OpenAI + deterministic fallback), Devanagari/Gujarati numeral parser, multi-page/PDF support, and synthetic bill test suite. |
| **AI Shopping & Business Assistants** | Partially implemented | Works via deterministic catalog/DB queries; missing handwritten shopping list scan endpoint and Gemini/OpenAI NLU enhancement when configured. | Add handwritten shopping list scan endpoint & optional LLM adapter while preserving deterministic DB grounding. |
| **Pricing Engine & Inventory Stress** | Implemented (19 tests) | Needs dedicated stress test at 1,000+ variants, bulk update verification, and multi-thread concurrency verification. | Add 1,000+ variant stress & performance benchmark suite. |
| **Private Shopkeeper Dashboard (`admin-web`)** | Partially implemented | Simple mode worked, but Advanced Mode lacked UI panels for: Suppliers & Purchase Orders, Pricing Rules editor, Staff RBAC, Store Settings, Audit Logs, Payment Reconciliation, Product Edit/Stock Adjust, and Customer Product Requests. | Implement all remaining Advanced Mode panels in `admin-web/`. |
| **Payment Security** | Partially implemented | Test mode HMAC & webhook idempotency verified; lacks official Razorpay sandbox test separation clarity and duplicate-checkout / delayed-webhook / amount-manipulation tests. | Add explicit tests for delayed webhook, amount tampering, duplicate checkout, full & partial refunds, cash/Khata. |
| **React Native Mobile Apps** | Partially implemented | `mobile-customer` had 4 basic screens (`tsc` unrun); `mobile-shopkeeper` had everything in one `App.tsx` without barcode scanner, POS, Khata, or inventory adjustment screens. | Modularize and complete both apps, install deps, run `tsc --noEmit` & unit tests, check Android build requirements. |
| **Privacy & Back-in-Stock Alerts** | Missing | Missing customer data export / account deletion workflow and back-in-stock alert subscriptions. | Implement `BackInStockAlert` & `/api/auth/export-data` + `/api/auth/account`. |
| **45 Mandatory Acceptance Scenarios** | Partially tested (19 tests) | Only backend API subset covered; missing browser E2E, viewport responsiveness, accessibility checks, and scenarios 36–40. | Build full Playwright + Vitest suite mapping every scenario 1–45. |
| **Live External Integrations** | Blocked by external dependencies | Live Razorpay KYC keys, live SMS/WhatsApp DLT credentials, Expo EAS login / JDK + Android APK signing keystore, Apple Developer certs. | Keep strictly separated & documented; never fake live credentials. |

---

## Post-Phase-3 Completion Summary (Verified 2026-12-01)
- **Catalog & Real Image Pipeline:** **166 kirana products (763 variants)** (`isSampleInventory` badge on seeds), plus Sharp WebP compression upload pipeline (`800×800` & `320×320` thumbnails, magic-byte validation), category SVG fallbacks, and camera/gallery upload in `admin-web` & `mobile-shopkeeper`.
- **Multilingual UI & Accessibility:** Verified all 4 languages (`hi`, `en`, `hi-Latn`, `gu`) on storefront & shopkeeper portal (`admin-web`), `Large Text` (`18px`), mobile bottom navigation bar, 1-tap Call/WhatsApp, spoken status (`🔊 सुनें`), and zero horizontal overflow across `320px–768px` & desktop.
- **Browser E2E, Sync & Pickup Workflows:** Verified SSE real-time sync (`/api/events/stream`), pre-checkout `POST /api/orders/validate-cart`, pickup slot rescheduling, pickup reminders, partial fulfilment approval/rejection, HTML/JSON downloadable invoices, POS sync, and invoice scanner (`14/14` Playwright Chromium assertions, `0` console/image/5xx errors, `1183ms` load / `49ms` API).
- **AI/OCR, Security & Mobile:** Added Sharp OCR preprocessing + `exceljs` + telemetry/timeouts/retries (`>=95%` printed & handwritten synthetic accuracy benchmarks), `npm audit` remediation (`0` critical/high in `backend --omit=dev`, `0` in `admin-web`), monorepo `metro.config.js`, `3/3` runtime tests each, and compiled genuine Android Hermes `.hbc` bundles (`2.25 MB` customer / `2.17 MB` shopkeeper).
- **Remaining External Blockers:** Native APK/AAB/IPA binary compilation requires JDK 17 (`brew install openjdk@17`) / EAS credentials; live Razorpay, Gemini/OpenAI keys, and DLT SMS credentials are external prerequisites. See `PHASE_3_REPORT.md` for full traceability matrix.
