# AURA — Threat model (2026-09-10)

Scope: the Next.js 15 app on Vercel, Supabase (Auth + Postgres + RLS), OpenRouter as the only model provider layer. No uploads, no web browsing, no tools/agents, no payments yet.

## Assets (what we protect, in order of damage)

| # | Asset | Where it lives | Worst case |
|---|---|---|---|
| 1 | `OPENROUTER_API_KEY` | Vercel env (server), `.env.local` | unbounded spend on our account |
| 2 | `SUPABASE_SERVICE_ROLE_KEY` | Vercel env (server) | full read/write of every user's data, user deletion |
| 3 | User sessions (Supabase cookies `sb-*`) | browser cookies, refreshed by middleware | account takeover |
| 4 | Chats and messages | `chats`, `messages` (RLS) | private conversations leaked |
| 5 | Personal data | `profiles` (email, name, avatar), `waitlist` (name, email, WhatsApp) | privacy incident, LGPD/GDPR exposure |
| 6 | Ledger and plan | `model_requests`, `usage`, `subscriptions` | limits bypassed, free riders, wrong billing later |
| 7 | OpenRouter credits | OpenRouter account | money |
| 8 | Infrastructure accounts | GitHub, Vercel, Supabase, OpenRouter, domain, email | everything above at once |
| 9 | Future: Stripe customers/subscriptions | Stripe + `subscriptions` | fake upgrades, chargebacks |

## Attackers

| Attacker | Capability | Goal |
|---|---|---|
| Anonymous | any HTTP request, landing page, waitlist | spam, scraping, find a hole |
| Bot / script with a Free account | signs up with a throwaway email, calls `/api/chat` directly with its own JWT/cookie | burn credits, parallel floods |
| Malicious authenticated user | crafts payloads, guesses UUIDs, calls Supabase REST directly with its own token | read/alter other users' data, escalate plan |
| Free user gaming limits | edits requests, replays, runs Compare in loops | free premium usage |
| Credential thief | finds a key in git, logs, screenshots, source maps | use our OpenRouter/Supabase keys |
| Prompt-injection author | writes text that tries to steer the model | make the model reveal secrets or act on data |

## Attack surfaces and what stands in the way

| Surface | Entry | Controls now in place |
|---|---|---|
| Landing `/` | public GET | static, no user data, CSP/HSTS, no secrets in bundle |
| `/api/waitlist` | public POST | same-origin, JSON-only, 8 KB cap, 5 req / 10 min per IP (per instance), honeypot, strict validation, DB length checks, insert-only privileges, duplicates not revealed |
| `/login` + Supabase Auth | public | Supabase rate limits (configure), PKCE, magic link with `token_hash`, no tokens in UI, friendly errors |
| `/auth/callback` | GET with `code`/`token_hash` | `next` restricted to relative paths (no `//`, `://`, `\`), forwarded host validated, errors mapped to reasons, URL never logged |
| Middleware | every `/app`, `/api/chat`, `/api/account`, `/login`, `/auth` request | session refresh, redirect/401, never crashes on missing config; routes re-check auth themselves (works even if middleware is bypassed, cf. CVE-2025-29927) |
| `/api/chat` | POST, cookie session | see the 10-layer list at the top of `app/api/chat/route.ts` |
| Compare / Synthesis | same route, `kind` | counted per model; synthesis input trimmed client-side and capped server-side |
| Supabase REST (direct) | any client with a user JWT | RLS on every table, ownership through relations (messages→chats, feedback→messages), non-negative ledger values, no client write on `usage`/`subscriptions`, waitlist insert-only |
| `/api/account/export` | GET, session | RLS-scoped, `Cache-Control: private, no-store`, 5/hour |
| `/api/account/delete` | POST, session | same-origin, id from session only, service role server-side, 3/hour |
| OpenRouter | server → provider | key only in `lib/openrouter.ts` (`server-only`), model allowlist, `max_tokens` cap, timeouts, key-level credit limit (configure) |
| Cookies / storage | browser | Supabase cookies SameSite=Lax, Secure on HTTPS; no tokens in localStorage by our code; nothing sensitive in sessionStorage |
| Headers / URLs / params | any | CSP, HSTS, nosniff, DENY framing, Referrer-Policy; every param validated server-side |
| Prompts | user → model | model has no tools, no secrets, no other users' data; injection can only affect the attacker's own answer |
| Future: uploads, browsing, tools, Stripe | not built | requirements written in SECURITY-CHECKLIST.md before they are built |

## Trust boundaries

```
Browser ──(cookie session, JSON, same-origin)──▶ Next.js route handlers ──(user JWT, RLS)──▶ Supabase
                                                   │
                                                   ├──(service role, filtered by user_id)──▶ Supabase (ledger, delete)
                                                   └──(server key, allowlisted model)───────▶ OpenRouter ──▶ model
```
Nothing to the right of the first arrow trusts anything the browser says about identity, plan, limits, model ids or cost.

## Severity scale

- **CRITICAL** — direct loss of keys, money or other users' data with low effort.
- **HIGH** — bounded but significant loss (credits, quota bypass, targeted data exposure) or a control that fails under realistic abuse.
- **MEDIUM** — needs preconditions or yields limited impact; still fix before scale.
- **LOW** — hygiene, hardening, defense in depth.
