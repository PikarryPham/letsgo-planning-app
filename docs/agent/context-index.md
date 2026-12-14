# Context index — which file answers which question

| Question | Read |
|---|---|
| What is this project, current status, what's next? | `docs/agent/project-context.md` → `docs/agent/progress.md` → `docs/agent/session-handoff.md` |
| How is the system put together (request flow, layers, modules)? | `docs/architecture/system-overview.md` |
| Tables, columns, invariants, which module owns what data? | `docs/architecture/data-model.md` (DDL: `server/db/migrations/*.sql`) |
| Why was X decided (stack, auth, concurrency, roles, legacy/deploy)? | `docs/architecture/decisions/0001…0007-*.md` (0006 = offline write queue, 0007 = Postgres/Neon + Vercel) |
| What does the reference site do (verified behaviour, formulas, ACs)? | `docs/features/reference/frame-timeline-stays.md`, `money-purchases-checklist.md`, `board-changes-routes.md` |
| What do we have vs the reference, what's deferred, parity score? | `docs/features/feature-inventory.md`, `docs/features/gap-analysis.md` |
| How do I build / change a feature module (patterns, APIs, DoD)? | `docs/features/specifications/module-contract.md` |
| What did each module's implementer leave behind? | `docs/agent/handoffs/*.md` (`iteration2-*.md` = latest) |
| Known bugs, deferred features, tech debt, missing assets | `docs/agent/known-issues.md` |
| How to survey the reference site again (auth flow, routes, limits)? | `docs/agent/reference-site-access.md` |
| Setup / configuration / deployment | `README.md` → "Multi-user app — chạy local" + "Deploy public (Vercel + Neon)"; ADR-0007 |
| Legacy Japan deck + budget model | `PROJECT_CONTEXT.md`, `docs/budget/BUDGET_CONTEXT.md` (unchanged by the upgrade) |

## Code map (start points)
- Server entry `server/index.js` (local) or `api/index.js` (Vercel, routed by `vercel.json`) → `server/app.js` (routing, static allowlist, CSRF) → `server/routes/<module>.js`.
- Shared server libs: `server/lib/{http,validate,security,access,repo,changes}.js`; totals `server/domain/summary.js`;
  cross-module hooks `server/lib/feedback-hooks.js` (`onFeedbackSaved`, `onPeopleChanged`); replay safety `server/lib/idempotency.js`.
- Client entry `web/index.html` → `web/js/main.js` (router) → `web/js/frame.js` (header) → `web/js/views/<page>.js`.
- Shared client: `web/js/core/{html,api,store,ui,format,theme,outbox}.js` (outbox = offline write queue, opt-in via
  `api.post|put|patch|del(path, body, { queue: { label, meta } })`), `web/js/components/review.js`, pure logic
  `web/js/shared/{plan,money,journeys,nights,stays-picks}.js` (plan/money also required by the server).
- Tests: `tests/helpers.js`, `tests/unit/*`, `tests/api/*`, `tests/e2e/run.js` (+ `tests/e2e/iteration2.js`).
