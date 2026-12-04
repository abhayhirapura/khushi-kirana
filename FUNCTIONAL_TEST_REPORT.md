# Functional Test Report

Date: 2026-12-04

## Passed

- Backend Vitest: 7 files, 45 tests passed.
- Customer frontend Vite production build passed.
- Shopkeeper admin Vite production build passed.
- Frontend ESLint completed with 0 errors and 30 warnings.
- Customer mobile runtime tests: 3/3 passed.
- Shopkeeper mobile runtime tests: 3/3 passed.
- Frontend `git diff --check`: passed.
- Live API health: `status=ok`, `db=connected`, `paymentMode=test`.
- Live products API: 176 catalog items returned.
- Live categories API: 4 categories returned.
- Live storefront: product cards rendered after cold-start completion.
- Live responsive checks: 390px mobile and 768px tablet had no horizontal overflow; mobile navigation was present.

## Not run in this environment

- Full browser E2E script: requires a local MongoDB service and currently checked-in demo APK artifacts.
- Native Android emulator smoke test and release APK rebuild: Android SDK/emulator and signing credentials were not available here.
- Real payment, OTP delivery, Cloudinary upload, and production admin mutation: intentionally not exercised to avoid real side effects.

