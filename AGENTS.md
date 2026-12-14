# AGENTS.md — entry point for AI agents

Multi-user travel planning app (Node ≥ 22.13, Postgres — Neon on Vercel, PGlite locally/tests — vanilla ES modules) **plus** the
legacy static Japan deck it grew from. Read only what your task needs (progressive disclosure).

## Database rule (ADR-0007)
All DB access is async: `await db.get/all/run`, `await db.tx(async () => …)`; never call the DB without `await`
(inside a transaction an un-awaited call escapes it). SQL is Postgres; migrations go in `server/db/migrations/NNN_*.sql`.

## Start of every session (≈5 files, in order)
1. `docs/agent/session-handoff.md` — where the last session stopped, what to do next.
2. `docs/agent/context-index.md` — map: which doc / file answers which question.
3. `docs/agent/known-issues.md` — open bugs, deferred features, tech debt.
4. The doc(s) the index points to for your task (e.g. a feature module → `docs/features/specifications/module-contract.md`).
5. Only then the source files involved.

## Commands
| Task | Command |
|---|---|
| Install deps (postgres, PGlite; Playwright core for E2E uses local Edge/Chrome) | `npm install` |
| Run app (http://127.0.0.1:3000/app/) | `npm start` · `npm run dev` (watch) |
| Migrate / seed demo / reset | `npm run db:migrate` · `npm run db:seed` · `node scripts/db.js reset --yes` |
| Lint + syntax ("typecheck") | `npm run lint` · `npm run typecheck` |
| Unit + API tests | `npm test` (one module: `TP_MODULES=money node --test tests/api/money.test.js`) |
| Browser E2E (2 users, 8 pages × 3 widths, dark mode) | `npm run test:e2e` (add `-- --shots` to refresh `docs/screenshots/app/`); Vercel shape: `npm run test:e2e:vercel` |
| Import old SQLite data / deploy | `npm run db:import-sqlite` · Vercel + Neon: README → "Deploy public", ADR-0007 |
| Everything (Definition of Done gate) | `npm run verify` |
| Legacy deck checks | see `README.md` → "Kiểm tra deck" / budget validation |

## Rules (non-negotiable)
- **Security**: SQL only with `?` params; every trip query filters `trip_id` and goes through `tripAccess()`; frontend builds markup with `html\`\`` + `render()` only (no `innerHTML`); user URLs through `safeUrl()`. Never commit secrets, access codes, cookies, `var/`, `*.local.md`.
- **Concurrency**: updates/deletes send `version`; use `server/lib/repo.js` helpers (409 on conflict, change log, revision bump). See ADR-0003.
- **Ownership**: a feature module = its route file + view + css + tests (`module-contract.md`). Don't edit another module's files; core changes are orchestrator work.
- **Schema**: never edit an applied migration; add `server/db/migrations/0NN_*.sql`.
- **One source of truth**: reference-site findings live in `docs/features/reference/*` (verified [V] / inferred [I] / unverified [U]); decisions in `docs/architecture/decisions/`; status in `docs/agent/progress.md`. Link, don't copy.
- **Language**: talk/report to the owner in Vietnamese; code and identifiers in English. Legacy deck content stays Vietnamese with place names untranslated (see `PROJECT_CONTEXT.md`).
- UI language is Vietnamese — follow docs/features/specifications/vi-glossary.md for every user-visible string.

## Workflow (feedback loop)
Implement → `npm run lint && npm test` → fix → `npm run test:e2e` for UI-affecting work → update **only the changed parts** of
`docs/agent/progress.md`, `known-issues.md`, `session-handoff.md` (and an ADR for architecture/security/DB decisions).

## Definition of Done
Lint + unit/API tests green · E2E green for UI changes · role checks + validation + isolation tests for new endpoints ·
works at 1440/768/390 px in light and dark · acceptance criteria referenced (met or listed as deferred) · handoff updated.
