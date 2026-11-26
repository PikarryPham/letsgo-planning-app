# Session handoff — 2026-11-26

## State
Iteration 1 of the multi-user upgrade is implemented and green (lint ✓, 104/104 unit+API, 43/43 E2E).
Parity ≈ 87 % by AC scoring (`docs/features/feature-inventory.md`). Nothing is committed yet: the working tree
contains all new files on branch `main` of this clone (remote `baseline` = `D:\japan-travel-plan`, untouched).

## Modified / added (top level)
- New: `AGENTS.md`, `CLAUDE.md`, `package.json`, `server/**`, `web/**`, `tests/**`, `scripts/{db,seed-demo,lint}.js`, `docs/{architecture,features,agent}/**`, `docs/screenshots/app/`.
- Changed baseline files: `.gitignore` (+`*.local.md`, `var/`, `.env`, `test-results/`), `.vercelignore` (+new app dirs), `README.md` (multi-user section). Deck/budget files unchanged.
- Local only (git-ignored): `prompt-multiuser.local.md` (original brief — contains reference credentials), `var/` (SQLite), `node_modules/`.

## Recommended next actions (priority order)
1. Owner review → commit on a feature branch (do not commit `*.local.md`).
2. Close parity gaps cheaply: Board flight-journey column + hover card (AC-BO-9/12), whole-board feedback (`trip` review target, AC-BO-17), phone hero fold (AC-FR-2), Stays phone summary row (AC-ST-13), hotel check-in card on Timeline (AC-TL-7).
3. Offline outbox (client ids + idempotent POST) → AC-FR-19, MO-15, CL-13, PU-11 (would lift parity above 90 %).
4. Product decision: should reviews pick a stay (AC-ST-11)?
5. `trips.home_tz` for home-time display; server-side read-only for past trips.
6. Deployment: Dockerfile + persistent volume (ADR-0005); `SECURE_COOKIES=1`, `TRUST_PROXY=1`.

## How to resume
`npm install` → `npm run verify` (must stay green) → read `context-index.md` for the area you touch.
