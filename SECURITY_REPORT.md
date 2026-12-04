# Khushi Kirana — Security & Privacy Report

## Vulnerabilities Identified & Fixed During Audit

1. **Removed Hardcoded JWT Fallback Secret**: Production now fails closed when `JWT_SECRET` is absent; non-production uses an ephemeral secret.
2. **Eliminated Auto-Admin Registration Escalation**: Public registration always creates customers; owner bootstrap is separately gated.
3. **Removed Mock Password Reset Link Exposure**.
4. **Fixed Payment Verification Bypass & Frontend Amount Tampering**: Amounts are server-computed in paise and payment signatures/webhooks are verified.
5. **Separated Customer & Shopkeeper Interfaces**: The customer app has no admin routes; the shopkeeper portal is isolated with RBAC and TOTP support.
6. **Customer Price Privacy**: Customer DTOs strip purchase costs, margins, supplier details, and price history.
7. **Inventory Race Condition & Non-Atomic Loop Fix**: Inventory deductions use conditional atomic updates with rollback handling.
8. **Hardening & Verification**: Helmet, strict CORS, NoSQL sanitization, rate limiting, OTP lockout, image magic-byte checks, data export/anonymization, and prompt-injection isolation are present.
9. **Dependency Security Audit**: `xlsx` was replaced with `exceljs`; backend retains a moderate transitive `uuid` advisory through ExcelJS.
10. **Production Fail-Safe & Signing Guards**: Production config validation, HTTP 500 masking, HTTPS mobile defaults, IDOR checks, and ignored signing keys are present.

## Current Verification

- Customer frontend production audit: 0 vulnerabilities after upgrading React Router to patched 7.18.7.
- Admin production audit: 0 vulnerabilities.
- Backend production audit: 2 moderate `exceljs` → `uuid` advisories; npm only offers a breaking ExcelJS downgrade, so invoice/Excel compatibility testing is required before changing it.
- Live API reports `paymentMode=test`; no real payment was initiated.

## Compliance Notes Requiring Business Verification

- Verify GSTIN/HSN and tax rates with a Chartered Accountant.
- Finalize the real shop address, timings, and verified live inventory before opening.
- Complete Razorpay KYC and webhook secret configuration before `PAYMENT_MODE=live`.
- Complete TRAI DLT registration before enabling live OTP SMS.

