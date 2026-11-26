# Reference site — access workflow & discovered routes (for re-surveys)

Credentials are **not** stored anywhere in the repo. Ask the owner for the trip URL token, access code and member name (they are in the owner's local, git-ignored `prompt-multiuser.local.md`).

## Entry point & authentication (verified 2026-11-25)
- The site root (`/`) is a trip-owner sign-in, **not** an access-code page — don't start there.
- Open a trip sub-page directly: `https://<host>/t/<trip-token>/stays.html` → access-code dialog (`input[name=code]`, button "Open").
- After the code: a "You are:" picker lists the trip's people → click the member → the device is bound (`POST claim`). Afterwards every request carries `x-trip-code` + `x-trip-device` headers (added by the page's fetch wrapper); state lives in localStorage (`pl-access-v1:<token>`, `pl-device-v1:<token>`).
- Reuse one browser session: we ran headless Edge with `--remote-debugging-port` and `playwright-core.connectOverCDP`, opening new tabs in the same context (shared localStorage) — no repeated authentication.
- **Read-only safety**: sub-agents used a helper that aborts every non-GET request to the reference host (`page.route`), so Save/Confirm/ticks could never write. Only the `claim` POST of the initial binding was sent (part of the login flow).

## Routes discovered (all 200 with member access)
Pages: `timeline`, `stays`, `money` (`?tab=balances|history`), `board`, `checklist` (`?list=packing`), `purchases`, `changes` (`#<entryId>`), plus `today`, `map`, `shopping`, `world`, `roadmap`, `year?y=`. Params: `?plan=<variant>`, `?mode=trip|plan`, `?now=`; deep link `#card=<rowKey>`.
Data (GET): `trip-data.json`, `feedback.json`, `done.json`, `changes.json`, `viewer.json`, `money.json`, `packing.json`, `receipt.json?id=`. Writes (POST, not exercised): `claim`, `feedback`, `done`, `expense`, `settle(ment)`, `receipt`, `packing`, `packing-tick`, `shop`.

## Access limitations
- Owner/admin features (`/admin`, owner sign-in, link rotation, member management) were **not** accessed (no owner credentials; out of scope) → [U] in the surveys.
- No server response to writes was observed (writes blocked by design) → write-side behaviour is [I] from page source.
- `today`, `map`, `shopping`, `world`, `roadmap`, `year` pages were discovered but not surveyed in depth (see gap analysis: Defer).
