# ADR-0004 — Authorization & data isolation

- Status: Accepted · 2026-11-25

## Role matrix (per trip, `trip_members.role`)

| Action | viewer | editor | owner |
|---|---|---|---|
| Read everything in the trip | ✓ | ✓ | ✓ |
| Own feedback (confirm/reject/note), claim own person | ✓ | ✓ | ✓ |
| Create/edit/delete content (days, items, stays, checklist, purchases, expenses, fx, people), toggle done, publish version | | ✓ | ✓ |
| Trip settings (title, dates, currency) | | ✓ | ✓ |
| Invites, member roles, remove members, assign people, delete trip | | | ✓ |

## Isolation rules
- Every trip-scoped table has `trip_id` FK `ON DELETE CASCADE`; every query filters by `trip_id` **and** the id (`repo.getRow` etc.).
- `tripAccess(db, req, tripId, minRole)` (`server/lib/access.js`) is the single gate: non-members get **404** (no existence oracle), insufficient role → 403.
- Ids are random (96–120 bit) — no sequential enumeration.
- Other members' emails are visible to owners only.
- A trip keeps ≥ 1 owner (demote/leave/remove blocked otherwise).
