# Bug Fix Report

## Fixed

- Catalog loading count no longer displays `0` while the initial API request is pending.
- Customer frontend lint command now runs because its missing ESLint dependencies were added.
- Stale mobile lockfiles were regenerated so clean installs can resolve the declared dependency graph.
- Browser QA scripts no longer depend on `/Users/.../Desktop/khushi`.
- Mobile runtime tests now work from any checkout path.
- CI now uses deterministic `npm ci` installs and runs frontend lint plus both mobile runtime suites.
- Customer React Router was upgraded from 6.x to patched 7.18.7.

## Existing production-upgrade fixes verified

- API v1 compatibility and health endpoints.
- Safe empty-database/demo-preview catalog behavior.
- Pickup-first ordering and delivery toggle support.
- Direct Merchant UPI/Cash on Pickup workflow with verification gates.
- Role-protected admin routes and private shopkeeper portal.

