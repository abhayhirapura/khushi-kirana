# Khushi Kirana — System Architecture

## Monorepo Layout
```
khushi/
├── packages/shared/       # Shared ESM/TS domain logic, prohibited policy, i18n, math, state machines
├── backend/               # Node.js + Express + Mongoose + Socket.IO + OpenAPI API
│   ├── src/config/        # DB, env validation, CORS, Swagger/OpenAPI spec
│   ├── src/models/        # Mongoose schemas with integer paise & base-unit stock
│   ├── src/middleware/    # Auth, RBAC, 2FA, rate-limit, sanitization, error handling
│   ├── src/services/      # Policy, Inventory, Pricing, Invoice OCR, AI, Payments, POS, Khata
│   ├── src/controllers/   # Customer, Admin, POS, Delivery, Webhook controllers
│   ├── src/routes/        # Versioned & compatibility API routes
│   ├── src/seeds/         # 550+ valid kirana product variants (strictly marked catalogSource='seed')
│   └── tests/             # Vitest + Supertest integration, concurrency, security & acceptance tests
├── frontend/              # Customer-Facing Web App (React + Vite + Tailwind) — NO admin code
├── admin-web/             # Private Shopkeeper Dashboard + POS Web App (React + Vite + Tailwind)
├── mobile-customer/       # Expo React Native TypeScript Customer App
├── mobile-shopkeeper/     # Expo React Native TypeScript Shopkeeper App
└── .github/workflows/     # CI/CD automated testing & build pipeline
```

## Key Architectural Decisions
1. **Strict Separation of Customer vs Shopkeeper Surfaces**:
   - Customer web (`frontend`) and mobile (`mobile-customer`) consume `/api/v1/store/*` and `/api/v1/customer/*` endpoints using strict DTO projections that strip `purchaseCostPaise`, `pricingRule`, `supplier`, `priceHistory`, and internal notes.
   - Admin/POS web (`admin-web`) and mobile (`mobile-shopkeeper`) authenticate via `/api/v1/admin/auth/*` (password + 2FA) and consume `/api/v1/admin/*` and `/api/v1/pos/*`.
2. **Integer Minor Units & Base Inventory Units**:
   - All money stored in integer **paise** (`100 paise = ₹1`) to eliminate floating-point rounding drift.
   - All loose/bulk inventory stored in **base units** (`g` for weight, `ml` for volume, `unit` for packaged items). Multiple customer variants (e.g., `250g`, `500g`, `1kg`, `5kg` of Kali Much Rice) reference one shared product inventory pool and deduct atomically via conditional `$gte` updates.
3. **Separate Payment Status & Fulfillment Status**:
   - `paymentStatus`: `unpaid` | `pending` | `paid` | `partially_refunded` | `refunded` | `khata_billed` | `failed`
   - `fulfillmentStatus`: `placed` | `confirmed` | `packing` | `ready_for_pickup` | `collected` | `out_for_delivery` | `delivered` | `completed` | `cancelled`
4. **Provider-Independent AI & OCR Layer**:
   - Deterministic rule engines handle prohibited-item enforcement, arithmetic verification, unit conversion, synonym categorization, and NLU grocery parsing with zero external API keys required.
   - Optional external Vision/LLM provider (e.g. `GEMINI_API_KEY` or `OPENAI_API_KEY`) plugs in cleanly via `aiProviderAdapter` when configured, with strict prompt-injection sanitization and PII minimization.
5. **Payment Security & Test/Live Mode**:
   - `PAYMENT_MODE=test` allows safe simulated test verification ONLY when explicitly in `test` mode and never in `live` mode.
   - `PAYMENT_MODE=live` requires real `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`, verifying HMAC-SHA256 signatures and webhook idempotency.
6. **Media Optimization, Real-Time SSE & Rural Performance**:
   - `mediaService.js` validates uploaded product photos via Sharp magic bytes, strips EXIF data, and outputs compressed WebP (`800×800` & `320×320` thumbnails).
   - Server-Sent Events (`/api/events/stream`) alongside Socket.IO push live store/price/order updates, backed by `POST /api/orders/validate-cart`, Express `compression()`, React `lazy()` route code-splitting, and mobile GET retry backoff.
