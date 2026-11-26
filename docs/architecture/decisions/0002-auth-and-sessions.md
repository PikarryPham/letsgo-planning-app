# ADR-0002 — Accounts, sessions, invites

- Status: Accepted · 2026-11-25

## Decision
- **Accounts**: email + password. Passwords hashed with scrypt (N=16384, r=8, p=1, 16-byte salt) — `server/lib/security.js`. Unknown-email logins verify against a dummy hash (constant-ish timing). Login/register rate-limited per IP (in-memory, `AUTH_RATE_LIMIT`/15 min).
- **Sessions**: opaque 256-bit random token in cookie `tp_session` (HttpOnly, SameSite=Lax, `Secure` when `SECURE_COOKIES=1`). Only `sha256(token)` is stored (`sessions.token_hash`). Sliding 30-day expiry (`SESSION_DAYS`), refreshed at most hourly.
- **CSRF**: SameSite=Lax + every non-GET `/api` call must send `X-Requested-With: travelplan` and JSON bodies must be `application/json` (cross-site forms cannot do either without CORS preflight, which the server never grants).
- **Sharing a trip** (reference site uses a shared access code + "who are you" picker): replaced by **per-trip invite codes** with a role (editor/viewer), optional expiry and max uses. Only `sha256(code)` is stored; the raw code is shown once to the owner. Accepting requires being signed in.
- **"You are …" identity**: a trip has `trip_people` (travellers, may have no account). A member *claims* one person; feedback, expenses and "done" marks are attributed to people. Owner can assign/unassign.

## Rejected
- Shared trip access code (reference behaviour): no per-user accountability, can't revoke one person, code leaks = full access.
- JWT: needs revocation list anyway; opaque DB sessions are simpler and revocable.
