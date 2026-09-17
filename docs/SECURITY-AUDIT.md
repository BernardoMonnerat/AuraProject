# AURA — Security audit and hardening (2026-09-10)

Audit of the full codebase as of `aura-mvp-v3` (redesign). Everything marked **Fixed** is in the code of `aura-mvp-v4`. Nothing was rebuilt; changes are small, local and listed at the end.

> **Build status: not executed.** This environment has no internet access, so `npm install`, `npm run build` and `npm audit` could not run. Static verification passed (imports/exports resolve, server-only boundaries respected, no secret referenced outside server modules, no `dangerouslySetInnerHTML`, JSON valid). Run locally before deploying:
> ```bash
> npm install && npm run build && npm audit
> ```

---

## Findings

| ID | Severity | Area | Finding | Status |
|---|---|---|---|---|
| F1 | CRITICAL | Secrets | An `OPENROUTER_API_KEY` used during development was shown outside a secure environment | **Requires action** (revoke + rotate; see checklist) |
| F2 | HIGH | Financial | Per-minute limit was checked *before* inserting the ledger row, so N simultaneous requests all passed; no cap on concurrent requests | **Fixed** (pending ledger row + in-flight cap + burst limiter) |
| F3 | HIGH | Financial | No daily **spend** budget — only a request count; a user could send 40 × 24 000-character prompts to the most expensive model per day | **Fixed** (`dailyCostUsd` per plan, `maxContextChars`, `maxOutputTokens` by plan, hard 16 384 ceiling) |
| F4 | HIGH | Financial | Client-supplied `history` (Compare) and DB history: 20 messages × 24 000 chars = ~480 000 chars of context per request | **Fixed** (context budget per plan, newest-first trimming) |
| F5 | HIGH | Data (IDOR through relation) | `messages` insert policy checked only `user_id`; a user could insert rows into another user's chat (invisible to the victim thanks to the select policy, but it polluted their `updated_at` via the trigger and stored junk under their chat). Same shape for `feedback` on other users' messages | **Fixed** (migration: ownership through `chats`/`messages` in `with check`) |
| F6 | HIGH | Ledger integrity | Clients may insert their own `model_requests`; negative `estimated_cost`/tokens would *decrease* their daily usage | **Fixed** (non-negative CHECK constraints; trigger uses `greatest(…,0)`; server ledger via service role) |
| F7 | MEDIUM | Errors | Raw OpenRouter messages reached the browser for non-operator errors (could carry upstream details) | **Fixed** (production sends only Aura's own text; raw stays in server log) |
| F8 | MEDIUM | CSRF | Cookie-authenticated POST routes relied only on SameSite=Lax | **Fixed** (explicit Origin check + JSON-only on every mutating route; Lax kept) |
| F9 | MEDIUM | Enumeration | `/api/waitlist` answered 409 "already on the list" | **Fixed** (duplicates return the same success) |
| F10 | MEDIUM | Spam / bots | Waitlist had no rate limit or bot check | **Fixed** (per-IP limiter, honeypot, size cap) + WAF rule documented |
| F11 | MEDIUM | Headers | No CSP, no HSTS | **Fixed** (production CSP + HSTS; domains documented) |
| F12 | MEDIUM | Config | Missing env vars produced generic 500s; `NEXT_PUBLIC_SUPABASE_URL` accepted anything | **Fixed** (`lib/env.ts` validates lazily and fails with a typed error → 503 + `[aura][ALERT]`) |
| F13 | MEDIUM | Logging | `console.error(err)` could echo objects containing tokens (e.g., a Supabase error with a request URL) | **Fixed** (`lib/log.ts` redacts keys, JWTs, bearer tokens, auth cookies, `token_hash=`) |
| F14 | MEDIUM | XSS surface | Model output rendered through react-markdown without an explicit link policy | **Fixed** (`components/ui/Markdown.tsx`: `skipHtml`, protocol allowlist, `rel="noopener noreferrer nofollow"`, `target=_blank`) |
| F15 | LOW | Redirects | `x-forwarded-host` used unvalidated for the post-login redirect base | **Fixed** (hostname regex) |
| F16 | LOW | Profile data | `user_metadata.avatar_url` rendered as `<img src>` unvalidated | **Fixed** (https only, length cap; name length cap) |
| F17 | LOW | Git hygiene | `.gitignore` covered `.env*.local` but not `.env.production`/`.env.development` | **Fixed** (`.env.*` ignored, `.env.example` allowed) |
| F18 | LOW | Payload | Unknown fields accepted silently; `Content-Length` not checked before parsing | **Fixed** (`rejectUnknownKeys`, size guards) |
| F19 | LOW | Account deletion | No rate limit; ad-hoc service-role client | **Fixed** (3/hour, shared `createAdminClient`) |
| F20 | LOW | Dependencies | No `package-lock.json` in the delivered project (never installed); `npm audit` not run | **Requires action** (install, commit lockfile, run audit) |

### Verified as already correct (no change)
- Model allowlist: `mode` can only be `auto`/`fast`/`think` or a catalog id; unknown values become Auto. Arbitrary OpenRouter ids were never possible.
- `OPENROUTER_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are read only in `server-only` modules; not in `NEXT_PUBLIC_`, bundle, HTML, stream payload (`meta` carries id/label/provider only), client console, localStorage or sessionStorage.
- Plan comes from `subscriptions` (select-only for clients); nothing the browser sends can change it.
- IDOR on `/api/chat?chatId=<other user>`: RLS makes the chat invisible → 404, and the message insert would fail too.
- `chats`, `subscriptions`, `usage`, `profiles` policies: own rows only; `usage` written only by a `security definer` trigger.
- Open redirect: `safeNext()` rejects `//`, `://`, `\`; middleware encodes `next`.
- Magic-link tokens: never rendered; callback URL never logged; expired/used links map to human messages.
- SQL injection: no raw SQL from user input anywhere; all queries go through supabase-js parameters.
- SSRF: the only server-side fetches are two constant OpenRouter URLs.
- Source maps: `productionBrowserSourceMaps` explicitly false.
- Next.js: `^15.3.1` (above the 15.2.3 fix for the middleware-bypass CVE-2025-29927); every protected route re-checks the session itself, so a middleware bypass alone gives nothing.

---

## Fix details (the important ones)

### F2/F3/F4/F6 — financial controls in `/api/chat`
- **Exploit before:** a script with one Free account fires 100 parallel requests; each sees `count = 0` for the last minute and passes; every request may carry ~120 k tokens of context to a premium model. Cost per minute: tens of dollars.
- **Fix:** layered limits, all server-side and configurable in `lib/plans.ts`:
  1. burst: 6 requests / 5 s per user (in-memory, per instance);
  2. per minute (DB count incl. pending rows);
  3. in-flight: Free 4 concurrent (Compare needs 3), via a `pending` ledger row opened **before** the provider call (service role) and closed after;
  4. daily requests (40) **and** daily spend (US$ 0.75 Free);
  5. context budget 48 000 chars Free; output 4096 tokens Free (8192 Pro), 16 384 hard ceiling in `lib/openrouter.ts`;
  6. premium gate: with `EARLY_ACCESS = false`, Free users cannot pick premium minds manually (403 `plan_required`) and Auto swaps to an included mind.
- **Files:** `app/api/chat/route.ts`, `lib/plans.ts`, `lib/openrouter.ts`, `lib/ratelimit.ts`, `lib/supabase/admin.ts`, `supabase/migrations/2026-09-10_security_hardening.sql` (pending status, non-negative constraints, trigger on update).
- **Residual:** without `SUPABASE_SERVICE_ROLE_KEY` the in-flight cap is off (degraded mode, logged). The per-minute check still has a millisecond race between count and insert — acceptable with the burst limiter and the OpenRouter key credit limit (see checklist). Global spend is bounded by the **key credit limit on OpenRouter**, which you must set.

### F5 — ownership through relations
- **Exploit before:** user A learns B's chat UUID (a shared screenshot, a leaked URL) and `POST`s to Supabase REST `messages` with `chat_id = B's chat, user_id = A`. RLS passed because it only checked `user_id`.
- **Fix:** `with check (auth.uid() = user_id and exists (select 1 from chats where id = chat_id and user_id = auth.uid()))`; same for feedback→messages. Policies split per operation.
- **Residual:** none known. Re-test with the SQL in SECURITY-CHECKLIST.md (section "RLS test").

### F7/F13 — what the user sees vs what the log keeps
- Production error messages come from `lib/stream.ts` only. Codes with `operator: true` (bad key, no credits, missing config) show "We couldn't finish this answer right now" and write `[aura][ALERT] …` to the server log.
- `lib/log.ts` redacts `sk-or-…`, JWTs, `Bearer …`, `sb-*-auth-token` cookies and `token_hash=`/`code=` query values before anything is written.

### F8 — CSRF
- Supabase cookies are `SameSite=Lax` (default in `@supabase/ssr`), which already blocks cross-site POSTs from carrying the session. Added: `Origin` must match the site URL / current host on `/api/chat`, `/api/waitlist`, `/api/account/delete`; bodies must be `application/json`. Client-side Supabase mutations (rename/delete chat, feedback) use the Authorization header, not cookies, and are not CSRF-able.

### F11 — headers
`next.config.ts` (production only): `Strict-Transport-Security: max-age=63072000; includeSubDomains`; CSP `default-src 'self'; script-src 'self' 'unsafe-inline' https://vercel.live; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://vercel.live; img-src 'self' data: blob: https://*.googleusercontent.com https://*.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`. Known weakness: `'unsafe-inline'` in `script-src` (Next.js hydration without a nonce pipeline). Upgrade path: nonce-based CSP in middleware after the beta.

---

## Abuse tests — expected results

| Test | Expected result | Where enforced |
|---|---|---|
| A. User A opens `/app/c/<B's chat id>` or calls `/api/chat` with it | 404 "Chat not found" (looks identical to a nonexistent chat) | RLS + route |
| B. Free user sends `plan: "pro"` or any extra field | 400 "Unexpected field" | `rejectUnknownKeys`; plan is read from DB |
| C. 100 simultaneous `/api/chat` | first ~4–6 run; the rest get 429 `slow_down` with `Retry-After` | burst limiter, in-flight cap, per-minute count |
| D. `mode: "openai/gpt-5.4"` or any raw provider id | treated as Aura Auto (allowlist) | route + `getModel` |
| E. `max_tokens: 999999` in the body | 400 "Unexpected field"; server cap is 4096 Free / 8192 Pro / 16 384 hard | route + `lib/openrouter.ts` |
| F. 5 MB prompt | 413 before parsing (Content-Length) or 400 "too long" after | `bodyTooLarge`, `str(max)` |
| G. Model answer containing `<script>` or `[x](javascript:alert(1))` | rendered as text; link dropped | `Markdown.tsx` (`skipHtml`, protocol allowlist) |
| H. `/auth/callback?next=https://evil.com` or `//evil.com` | lands on `/app` | `safeNext` |
| I. Any protected route without a session | 401 JSON (API) or redirect to `/login?next=` (pages) | middleware + route |
| J. Nonexistent chat UUID | 404 page / 404 JSON | `notFound()`, route |
| K. Provider error containing internal text | user sees Aura's sentence; log has details, redacted | `providerMessage`, `lib/log.ts` |
| L. OpenRouter offline | timeout after 45 s → "This is taking longer than expected" + Retry; `[aura][warn] provider_timeout` | `lib/openrouter.ts` |
| M. Supabase offline | 503 "We couldn't finish this answer right now" (API); `/login?error=unavailable` (pages); landing still renders | middleware + routes |
| N. Rate limit reached | 429 with a human message and `Retry-After` | route |
| O. Session expired mid-use | 401 → app redirects to `/login?next=<page>` | ChatView/CompareView |
| P. Magic link expired / reused | `/login?error=expired` → "This link has expired. Request a new one below." | callback + `lib/auth.ts` |
| Q. Compare fired in a loop | each column counts as one request; limits above apply; synthesis counts too | route (`kind`) |
| R. Reading `service_role` from the browser | impossible: only in `lib/supabase/admin.ts` (`server-only`), never in a `NEXT_PUBLIC_` var, never sent in any response | static check |

---

## Files changed in this pass

**New:** `lib/env.ts`, `lib/log.ts`, `lib/ratelimit.ts`, `lib/security.ts`, `lib/validate.ts`, `lib/supabase/admin.ts`, `components/ui/Markdown.tsx`, `supabase/migrations/2026-09-10_security_hardening.sql`, `docs/THREAT-MODEL.md`, `docs/SECURITY-AUDIT.md`, `docs/SECURITY-CHECKLIST.md`, `SECURITY.md`

**Rewritten:** `app/api/chat/route.ts`, `app/api/waitlist/route.ts`, `app/api/account/delete/route.ts`, `app/api/account/export/route.ts`, `lib/plans.ts`, `next.config.ts`, `.env.example`, `.gitignore`

**Edited:** `lib/openrouter.ts` (env, max_tokens ceiling, `empty` code), `lib/stream.ts` (new codes), `lib/supabase/server.ts` (server-only, env), `app/auth/callback/route.ts` (host validation, redacted log), `app/app/layout.tsx` (avatar/name sanitizing), `components/app/Message.tsx` + `components/app/CompareView.tsx` (use `Markdown`), `supabase/schema.sql` (in sync with the migration), `README.md`

**Untouched:** every visual component from the redesign, the router, the model catalog, the login form, the Supabase schema shape (no table dropped, no column removed).

## Risks fixed
F2–F19 above.

## Risks remaining (with owner)
| Risk | Severity | Mitigation available now | Owner |
|---|---|---|---|
| Exposed dev key still valid | CRITICAL until rotated | Revoke + rotate (checklist §1) | you |
| No lockfile / `npm audit` not run | MEDIUM | `npm install`, commit lockfile, `npm audit` | you |
| In-memory limiters are per instance | MEDIUM | Vercel WAF rate limit on `/api/*` (checklist §3) | you |
| `'unsafe-inline'` scripts in CSP | LOW | nonce-based CSP after beta | later |
| Supabase Auth abuse (magic-link spam) is limited only by Supabase's own rate limits | MEDIUM | tighten Auth rate limits + enable CAPTCHA (checklist §2) | you |
| Degraded ledger without service-role key | MEDIUM | set `SUPABASE_SERVICE_ROLE_KEY` in Vercel (server only) | you |
| No alerting on `[aura][ALERT]` | MEDIUM | log drain / daily check (checklist §3) | you |

---

## SECURITY GATE

**PASS WITH REQUIRED ACTIONS.**

No CRITICAL or HIGH vulnerability remains in the code. Two items are outside the code and block the public beta until done: (1) revoke and rotate the exposed OpenRouter key and set a credit limit on the new one; (2) install dependencies, commit the lockfile, run `npm run build` and `npm audit`. Plus the manual configuration in `SECURITY-CHECKLIST.md` (migration applied, service-role key in Vercel, Supabase Auth rate limits, Vercel WAF rule). With those done, AURA is technically ready for a public beta with real users and real money at the scale of an early product.
