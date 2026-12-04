# Full Project Audit

Date: 2026-12-04
Audited branch: `dev/production-upgrade` at `e06e398`

## Scope

- Customer web app (`frontend`)
- Private shopkeeper web app (`admin-web`)
- Express/MongoDB API (`backend`)
- Customer and shopkeeper Android/Expo projects
- Shared business rules (`packages/shared`)
- Cloudflare Pages customer deployment and Render API
- Netlify/Render/CI configuration

## Findings

1. The live deployment is built from the production-upgrade branch, not the older `main` storefront.
2. The live API is reachable at `https://khushi-kirana-api.onrender.com/api/v1` and reports MongoDB connected.
3. The catalog endpoint returned 176 items and the categories endpoint returned four grocery categories.
4. The first cold-start observation can show a zero count while the API request is still pending. The customer UI now announces `Loading…` instead of presenting `0 items` during that state.
5. The backend already protects production inventory with published/archived/live-inventory filters and safely seeds only when the database is empty or explicitly in demo-preview mode.
6. Customer and admin API routes are mounted under both `/api/v1` and `/api` for deployment compatibility.
7. The customer app does not expose admin links or shopkeeper APK links.
8. The original mobile runtime tests and browser QA scripts contained environment-specific assumptions. Tests now resolve the repository root dynamically and import the checked-in shared rules directly.
9. Frontend linting was declared but its dependencies were missing. The toolchain and lockfile are now present.
10. Customer React Router was upgraded to patched 7.18.7; the customer production dependency audit is clean.

## Data preservation

No production database writes, destructive seed, payment, order, account, or image-storage operations were performed during this audit.

