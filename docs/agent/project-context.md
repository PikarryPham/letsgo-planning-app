# Project context

**Goal** (owner request, 2026-11-25, `prompt-multiuser.local.md` — git-ignored because it holds reference-site credentials):
upgrade the static Japan travel deck (`D:\japan-travel-plan`, cloned here with full history) into a **multi-user travel
planning web app** with ≥ 90 % functional + UI/UX parity with the verified feature set of a reference trip-planning
site (Timeline, Stays, Money, Board, Checklist, Purchases, Changes), keeping the existing deck working.

**Baseline kept**: `index.html` / `index-internal.html` (itinerary deck), `home.html` (hub), `budget/` (budget model + deck),
`data/`, `assets/`, `tools/`, `docs/budget/`, `PROJECT_CONTEXT.md` (deck knowledge base). Untouched; served by the new server.

**New**: `server/` (Node API), `web/` (app at `/app/`), `tests/`, `scripts/`, `docs/{architecture,features,agent}/`, `AGENTS.md`.

## Constraints
- Zero runtime dependencies; Node ≥ 22.13 (`node:sqlite`). Dev dependency: `playwright-core` (drives locally installed Edge/Chrome).
- No credentials, cookies or private reference data in the repo. Reference findings are generic (people → P1/P2, no prices/bookings).
- Original visual design (tokens in `web/css/base.css`); parity is functional + layout/workflow, not a copy of the reference's code or assets.
- Images without reuse rights → placeholder tiles (type icon on tint). Users may paste their own image URLs.

## Key decisions (details in ADRs)
0001 Node built-ins + SQLite + vanilla ESM · 0002 accounts/sessions/invite codes replace the shared access code ·
0003 optimistic versions + revision polling + change log · 0004 roles owner/editor/viewer, 404 for non-members ·
0005 legacy deck served from an allowlist; deploy as one Node service (not Vercel serverless).

## Reference vs ours — deliberate differences
- Shared trip access code + per-device identity → real accounts, invite codes, per-trip roles, claimed "You are" person.
- Plan content authored outside the UI (JSON pushed by a planner) → full CRUD in the UI for every entity.
- One total-per-person rule everywhere (reference Board footer and header disagreed).
- Base currency per trip (reference hard-codes VND); "round up to 5,000" display only when base = VND.
- Offline queues / service worker → deferred (see known issues).
