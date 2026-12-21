# NOVACAB 360 — OFX Bridge integration lot 3

Date: 16 December 2026

## Changes
- Portal OFX entitlement resolution remains based on the central cabinet grant and optional member override.
- Added `apps/portal/public/ofx-bridge/access-guard.js`, which checks the central Supabase session, active team membership, product lifecycle, cabinet entitlement and member override before the static OFX bundle is allowed to run.
- Loaded the guard before the OFX application bundle.
- Added a regression test covering the guard and entitlement sources.
- The guard uses only the central project URL and its public publishable key. It does not contain a service-role key.

## Verification
- `npm run test:portal`: 10/10 passed.
- Supabase project `ybewryneaksqhtlagvxk` is ACTIVE_HEALTHY.
- Verified RLS policies on `novacab_platform_software`, `novacab_cabinet_software_access`, `novacab_team_software_access`, and `team`.
- The RLS policies restrict cabinet grants to cabinet members / Super Admin, member overrides to the member / cabinet admin / Super Admin, and grant mutation to authorized admins.

## Important limits
- The access guard is a browser-side gate, not a substitute for server-side protection of static assets. Static files under `/ofx-bridge/` can still be fetched directly if their URLs are known. Any sensitive persisted OFX data must remain protected by RLS; no secret may be placed in the bundle.
- OFX conversion history is not yet wired to the OFX tables.
- The supplied OFX app is a compiled bundle; React/Vite source code was not included.
- `npm run build:unified` was attempted but could not run because Vite is not installed in this runtime (`vite: not found`). No successful production build is claimed.
- Real Edge browser tests with a central NOVACAB session, denied member override, and cabinet entitlement are still required.
- The legacy OFX Supabase project has not been deleted or paused, to preserve rollback options.
