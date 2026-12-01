# Khushi Kirana — Security & Privacy Report

## Vulnerabilities Identified & Fixed During Audit
1. **Removed Hardcoded JWT Fallback Secret**: Previously `authMiddleware.js`, `generateToken.js`, and `productController.js` fell back to `'fallback_secret_key'`. Now `backend/src/config/env.js` fails closed in `production` if `JWT_SECRET` is absent and generates a random per-process ephemeral secret in non-production.
2. **Eliminated Auto-Admin Registration Escalation**: Previously `registerUser` promoted the first registered user to `'admin'`. Public registration now ALWAYS assigns `'customer'`. Owner initialization uses `/api/admin/auth/bootstrap-owner` gated by `ADMIN_BOOTSTRAP_SECRET` when zero owners exist.
3. **Removed Mock Password Reset Link Exposure**: Removed the endpoint that returned `/reset-password/${user._id}` in JSON.
4. **Fixed Payment Verification Bypass & Frontend Amount Tampering**: Previously `paymentController.js` accepted `isMock: true` and trusted `req.body.amount`. Now all order amounts are computed server-side in integer paise, `PAYMENT_MODE=live` strictly blocks test payments when gateway keys are absent, and signatures + webhooks use `crypto.timingSafeEqual` HMAC-SHA256 verification with idempotency keys.
5. **Separated Customer & Shopkeeper Interfaces**: Removed `/admin`, `AdminRoute`, and `DeliveryPartnerDashboard` from `frontend/`. Created an isolated `admin-web/` deployment with separate `/api/admin/auth/login` + RFC 6238 TOTP 2FA + RBAC (`owner`, `staff`, `cashier`, `inventory_manager`).
6. **Customer Price Privacy**: Customer endpoints use `Product.toCustomerDTO` and `Order.toCustomerDTO`, stripping `purchaseCostPaise`, `weightedAvgCostPaise`, `costSnapshotPaise`, `pricingRuleId`, `primarySupplier`, and `PriceHistory`.
7. **Inventory Race Condition & Non-Atomic Loop Fix**: Replaced non-atomic loop deductions with conditional `$expr` `$gte` atomic updates + compensating rollbacks.
8. **Hardening & Phase 2 Verification**: Added `helmet` security headers, strict CORS allowlists (`CUSTOMER_APP_ORIGINS`, `ADMIN_APP_ORIGINS`), recursive NoSQL `$`/`.` payload sanitization, strict string credential type validation in login endpoints (preventing non-string object crashes), rate limiting (`apiRateLimiter`, `authRateLimiter`), OTP brute-force lockout (`429` after 5 wrong attempts), login lockout, GDPR-style customer data export (`GET /api/auth/export-data`) & account anonymization (`DELETE /api/auth/account`), and prompt-injection isolation (`isolateUntrustedDocumentText`).

## Compliance Notes Requiring Business Verification Before Production Launch
- GSTIN registration and HSN/SAC tax rate configuration per SKU (`taxRateBps`, `taxInclusive`) must be verified by a Chartered Accountant.
- FSSAI registration number and shop contact details should be populated in `StoreSettings`.
- Live Razorpay KYC & webhook secret configuration must be completed prior to switching `PAYMENT_MODE=live`.
- SMS/WhatsApp DLT template registration (for India TRAI compliance) is required before enabling live OTP SMS delivery.
