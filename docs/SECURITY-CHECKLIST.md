# AURA — Security checklist (manual configuration and launch)

Everything here is outside the code. Do it in order; §1 and §4 block the beta.

## §1. The exposed OpenRouter key (mandatory, first)
- [ ] OpenRouter → Activity/Usage: look at the old key's usage for anything you don't recognize (unexpected models, volumes, hours).
- [ ] OpenRouter → Keys: **revoke** the old key.
- [ ] Create a new key **with a credit limit** (e.g., what you accept losing in a bad week). This is the global spend ceiling for AURA; the app's per-user budgets sit under it.
- [ ] Put the new key **only** in Vercel → Environment Variables (Production; separate keys for Preview if you use previews) and in your local `.env.local`.
- [ ] Never paste it in chats, screenshots, issues, docs or commits again. If it shows up anywhere, repeat this section.
- [ ] Keep `OPENROUTER_API_KEY` out of `NEXT_PUBLIC_*` forever (the code reads it only in `lib/openrouter.ts`).

## §2. Supabase
**Database**
- [ ] Fresh project: run `supabase/schema.sql` (it includes every migration). Existing project: run the files in `supabase/migrations/` that were not applied yet, in name order — for 1.6.1 that is `2026-12-15_seguranca_banco.sql`, `2026-12-16_seguranca_studio.sql`, `2026-12-17_seguranca_pagamentos.sql` and `2026-12-18_seguranca_chat.sql`. All are idempotent and non-destructive.
- [ ] Storage → bucket `studio`: private, with allowed MIME types and a 100 MB file limit (set by `2026-12-16_seguranca_studio.sql`; confirm in the dashboard).
- [ ] Mercado Pago → Webhooks: events "Pagamentos" **and** "Planos e assinaturas" (includes `subscription_authorized_payment`, which renews card subscriptions). Without it, card subscribers fall back to free 3 days after the next billing date.
- [ ] RLS test (SQL Editor, as postgres): create two test users, then run as each (`set role authenticated; set request.jwt.claims = '{"sub":"<uuid>"}'`) — or simply use two browsers — and confirm:
  - `select * from chats` shows only your own;
  - `insert into messages (chat_id, user_id, role, content) values ('<other user chat>', auth.uid(), 'user', 'x')` fails;
  - `insert into feedback (user_id, message_id, rating) values (auth.uid(), '<other user message>', 'like')` fails;
  - `update subscriptions set plan = 'pro'` fails; `insert into usage …` fails;
  - `update messages set chat_id = '<other user chat>' …` fails (no update on messages from the client);
  - `insert into waitlist …` with the anon key fails (only the server writes);
  - `select custo_usd from studio_videos` fails (internal columns are not readable);
  - `insert into model_requests (…, estimated_cost) values (…, -5)` fails (check constraint).
- [ ] Confirm `status in ('pending','ok','parado','error')` on `model_requests` (`\d model_requests` or Table Editor).

**Auth**
- [ ] Email template *Magic Link*: `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email` (cross-device links; see README).
- [ ] Authentication → Rate Limits: lower "Rate limit for sending emails" to what a human needs (e.g., 2 per hour per address is Supabase's default for OTP resends; keep it), and set token verifications per IP to a low value.
- [ ] Authentication → Attack Protection: enable **CAPTCHA** (Cloudflare Turnstile or hCaptcha) for sign-in when you open the beta publicly. (The login form will need the captcha token passed to `signInWithOtp`/`signInWithOAuth` — a small change; ask when you enable it.)
- [ ] Authentication → URL Configuration: Site URL = production domain; Redirect URLs = `https://<domain>/auth/callback`, `http://localhost:3000/auth/callback`, and the Vercel preview pattern only if you use previews.
- [ ] Authentication → Email: "Confirm email" as you prefer; OTP expiry 1 h max.
- [ ] Providers → Google: Client ID/Secret from Google Cloud; redirect URI `https://<ref>.supabase.co/auth/v1/callback`.

**Keys and access**
- [ ] `service_role` key: only in Vercel env (server) — never in the browser, never in `NEXT_PUBLIC_`.
- [ ] Project Settings → API: keep the anon key (public by design); do not create extra keys without need.
- [ ] Enable MFA on the Supabase org; one account per person; least privilege for members.
- [ ] Backups: Supabase daily backups (Pro) or a scheduled `pg_dump` before the beta.

## §3. Vercel
- [ ] Environment Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL` (with `https://`), `OPENROUTER_API_KEY` (Sensitive), `SUPABASE_SERVICE_ROLE_KEY` (Sensitive). Production / Preview / Development kept separate; previews may use a separate OpenRouter key with a tiny limit.
- [ ] Deployment Protection: enable for Preview deployments (Vercel Authentication) so unfinished builds aren't public.
- [ ] Domain: production domain attached; HTTPS enforced (Vercel does this); `www` → apex redirect as you prefer.
- [ ] **Firewall → Rate limiting** (Vercel WAF): rules for `/api/chat` (e.g., 30 req / 60 s per IP), `/api/waitlist` (5 / 10 min per IP), `/auth/*` and `/login` (20 / min per IP). This is the global layer the in-code limiter can't provide across instances.
- [ ] Firewall → Bot protection / Attack Challenge Mode: on for the public beta; block obvious scrapers on `/api/*`.
- [ ] Logs: filter `[aura][ALERT]` and `[aura][security]`; configure a Log Drain (or check daily) so a bad key / empty credits is noticed in minutes, not days.
- [ ] Function limits: confirm `maxDuration = 120` is allowed by your plan; otherwise set 60 in `app/api/chat/route.ts`.
- [ ] After deploy: `curl -I https://<domain>` shows `strict-transport-security`, `content-security-policy`, `x-frame-options: DENY`, `x-content-type-options: nosniff`, no `x-powered-by`.

## §4. Build and dependencies (blocks the beta)
- [ ] `npm install` → commit `package-lock.json` (reproducible builds, auditable).
- [ ] `npm run build` → zero errors. `npm run typecheck` → zero errors.
- [ ] `npm audit` → read every High/Critical. Fix with `npm audit fix` (no `--force`); for anything needing a major bump, upgrade deliberately and re-run the build. Keep `next` ≥ 15.3.x (middleware-bypass fix).
- [ ] `npm run models:check` → all ids OK.

## §5. GitHub (before the first push)
- [ ] Repository **private**.
- [ ] `git status` shows no `.env*` (only `.env.example`); run `git log -p | grep -i "sk-or-"` → nothing.
- [ ] Settings → Code security: enable **Secret scanning** + push protection, **Dependabot alerts** and security updates.
- [ ] 2FA required for the org/owner; one account per person; collaborators with least privilege.
- [ ] Branch protection on `main` once a second person commits (PR + review, no force-push).
- [ ] `SECURITY.md` in the root (included) with a contact for responsible disclosure.

## §6. Admin accounts (GitHub, Vercel, Supabase, OpenRouter, domain registrar, admin email, Stripe later)
- [ ] MFA/2FA on every one, preferably an authenticator app or hardware key, not SMS.
- [ ] Individual accounts; no shared passwords; a password manager.
- [ ] The admin email account itself has MFA and recovery codes stored offline (it can reset everything else).
- [ ] Least privilege: contractors get member/deploy roles, never owner.

## §7. Privacy, LGPD/GDPR and terms (needs legal review before global operation — this is not legal advice)
Already in the product: data export (`/api/account/export`), account deletion with full cascade (`/api/account/delete`), minimal data collection, no third-party analytics, no ads.
Needs a lawyer's eyes before you serve users in the EU/US and before charging:
- [ ] Privacy policy: what is stored (email, name, avatar, chats, usage), why, for how long, subprocessors (Supabase, Vercel, OpenRouter and the model providers behind it), international transfers.
- [ ] Terms of use: acceptable use, no guarantees on model output, account termination.
- [ ] Legal basis and consent flow (LGPD art. 7 / GDPR art. 6), DPO/contact point, breach-notification process.
- [ ] Retention: decide how long chats and `model_requests` are kept; add a cleanup job if you promise a limit.
- [ ] Data residency: Supabase region choice vs. where your users are.

## §8. Not built yet — requirements to honor when they are
**Uploads (Attach):** MIME allowlist (pdf, docx, txt, csv, xlsx, png, jpg) checked by content, not extension; size cap (e.g., 10 MB); private Supabase Storage bucket with RLS; signed URLs with short expiry; server-side text extraction in an isolated function; never serve user files from the app origin; random storage names (never the user's filename); malware scanning for shared/public files; per-plan storage quota.
**Web search / browsing (SSRF):** only fetch URLs returned by a search API you control; if user URLs are ever fetched: allow `http(s)` only, resolve DNS and reject private ranges (10/8, 172.16/12, 192.168/16, 127/8, 169.254/16, ::1, fc00::/7), block cloud metadata hosts (169.254.169.254, metadata.google.internal), cap response size and time, no redirects to private ranges.
**Tools / agents (prompt injection):** the model never gets keys, DB access, env vars or other users' data — today it gets only text. When tools exist: explicit per-tool permissions, read-only by default, user confirmation for any action with side effects, tool inputs validated like API inputs, treat all model output as untrusted.
**Stripe:** plan changes only from verified webhooks (`stripe.webhooks.constructEvent` with the signing secret), idempotency keys per event id, prices from Stripe/server (never from the client), `subscriptions` written by the server only (already enforced by privileges), Customer Portal for cancellations, reconcile on `invoice.paid`/`customer.subscription.updated`.

## §9. Launch checklist (the day you open the beta)
- [ ] §1 done (key rotated, credit limit set).
- [ ] §4 done (build green, lockfile committed, audit reviewed).
- [ ] Migration applied; RLS test passed with two accounts.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` set in Vercel production (ledger in full mode; account deletion works).
- [ ] Vercel WAF rules active; bot protection on; preview protection on.
- [ ] Supabase Auth rate limits tightened; CAPTCHA decision made.
- [ ] Headers verified with `curl -I`.
- [ ] `docs/REVISAO-BETA.md` "Falhas simuladas" section executed on production.
- [ ] Someone owns `[aura][ALERT]` and knows the two things to do (add OpenRouter credits / rotate key).
- [ ] Privacy policy and terms linked from the landing footer (even a v1).

## Segurança 2.3.0 (login, duas etapas e pagamentos)

- [ ] Banco existente: rodar `supabase/migrations/2026-12-23_seguranca_2fa_pagamentos.sql` **antes** de publicar a 2.3.0 (sem ela os avisos de pagamento respondem 500 e o Mercado Pago repete).
- [ ] Banco existente: depois dela, rodar `supabase/migrations/2026-12-24_afiliados.sql` **antes** de publicar a 2.4.0 (sem ela os pagamentos de planos falham ao procurar o afiliado).
- [ ] Supabase → Authentication → Multi-Factor: TOTP ligado.
- [ ] Supabase → Email Templates: `{{ .Token }}` em *Magic Link* e em *Confirm signup*; código de 6 números.
- [ ] Supabase → Authentication → SMTP próprio (o de teste manda poucos e-mails por hora).
- [ ] Mercado Pago → Webhooks: "Pagamentos" e "Planos e assinaturas" para `/api/pagamentos/aviso`, com a assinatura secreta em `MERCADOPAGO_WEBHOOK_SECRET`.
- [ ] Vercel: `CRON_SECRET` definido (a rotina diária entrega recargas, devolve débitos sem entrega e esvazia a fila).
- [ ] Testar com uma conta real: entrar com o código, ligar a verificação, sair, entrar de novo, usar um código de recuperação.
- [ ] Ligar a verificação em duas etapas nas contas do próprio dono em Supabase, Vercel, GitHub e Mercado Pago.
