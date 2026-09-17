# AURA MVP — Revisão técnica para beta (2026-09-09)

Escopo: estabilidade para lançar um beta fechado. Sem mudança de identidade visual, arquitetura ou features novas. Tudo que está aqui já foi aplicado no código do zip; este documento explica **o que**, **por quê** e **como substituir** se você preferir aplicar à mão.

> Continua valendo o aviso do README: o código não foi compilado neste ambiente (sem internet para `npm install`). Rode `npm run build` antes de qualquer deploy; se aparecer erro de tipo, me mande a saída.

---

## Sumário

| # | Prioridade | Situação encontrada | Risco | Correção |
|---|---|---|---|---|
| 1 | Auth por e-mail | Magic link só funcionava no **mesmo navegador** que pediu o e-mail (fluxo PKCE). Pedir no PC e abrir no celular = "Sign-in failed". Link expirado/usado caía na mesma mensagem genérica. `next=` aceitava `//evil.com`. | Alto: é o caminho de entrada do beta | Callback aceita `token_hash` (qualquer dispositivo) + `code` (Google) + erros do Supabase; mensagens por motivo; template de e-mail no README; `next` validado |
| 2 | Auth em produção | `origin` atrás do proxy da Vercel; sem tratamento de env ausente (middleware quebrava **todas** as rotas, inclusive a landing) | Alto | `x-forwarded-host` no callback; middleware nunca lança; matcher só nas rotas que precisam de sessão |
| 3 | `/api/chat` + OpenRouter | Sem timeout (request podia ficar preso até o limite da Vercel); 402 (sem créditos) e 401 (chave inválida) mostravam ao usuário "Check OPENROUTER_API_KEY"; resposta vazia era tratada como sucesso; erro de contexto longo virava "Model unavailable"; exceção não tratada = 500 sem JSON; parar a resposta era registrado como erro `failed` | Alto | Timeout de 45 s até o 1º token e 30 s de silêncio; mapa de erros completo (`credits`, `context_length`, `blocked`, `empty`, `stopped`…); mensagens seguras em produção + `[aura][ALERT]` no log; try/catch global |
| 4 | Auto / manual / Compare / histórico | Lógica correta. Achados: Compare perdia colunas se você mudasse a seleção depois; "Stop" deixava spinner infinito; síntese podia estourar 24 k chars e não tinha "Try again"; 401 (sessão expirada) virava "Request failed" em vez de mandar para o login; falhas de rename/archive/delete eram silenciosas | Médio | Corrigido em `CompareView`, `ChatView`, `Sidebar` |
| 5 | Telas de erro | Não existiam `error.tsx`, `global-error.tsx`, `not-found.tsx`. Qualquer exceção em página mostrava a tela padrão do Next; chat inexistente mostrava o 404 genérico | Alto (imagem do produto) | Quatro boundaries na identidade da Aura + `loading.tsx` no app |
| 6 | Estados de UI | Faltava: reenviar link com cooldown, campo desabilitado durante envio, "Thinking…" vs "No answer." nas colunas, botão "New chat" quando o contexto estoura, "Sign in" quando a sessão expira | Baixo | Feito |
| 7 | Segurança | OK no essencial: chave só no servidor (`server-only`), RLS por usuário, waitlist com insert anônimo apenas. Achados: `metadataBase` quebrava o build se `NEXT_PUBLIC_SITE_URL` viesse sem `https://`; sem headers de segurança; requests com erro consumiam a cota diária | Baixo–Médio | `siteUrl()` tolerante; headers em `next.config.ts`; trigger conta só `status = 'ok'` (+ migração) |

Não encontrei nenhuma chave privada no cliente. `grep` por `OPENROUTER_API_KEY` e `SERVICE_ROLE` só aparece em `lib/openrouter.ts`, `app/api/account/delete/route.ts` e docs.

---

## Como aplicar

O zip `aura-mvp-v2.zip` já contém tudo. Se quiser aplicar sobre a sua cópia:

**Substituir o arquivo inteiro** (copie do zip, sobrescreva):

| Arquivo | O que mudou |
|---|---|
| `app/auth/callback/route.ts` | token_hash + code + erros do Supabase; `x-forwarded-host`; `next` seguro; limpa cookie `aura_next` |
| `app/login/LoginForm.tsx` | mensagens por motivo (`expired`, `invalid`, `browser`, `config`…), reenvio com cooldown de 60 s, validação de e-mail, campo desabilitado durante envio, cookie `aura_next`, `emailRedirectTo` sem query string |
| `lib/supabase/middleware.ts` | nunca lança; env ausente → 503 (API) ou `/login?error=config`; Supabase fora → `/login?error=unavailable` |
| `middleware.ts` | matcher restrito a `/app`, `/api/chat`, `/api/account`, `/login`, `/auth` |
| `lib/openrouter.ts` | timeouts, `mapStatus(status, message)`, leitura segura de corpo de erro, erro dentro de `choices[0]`, cancelamento limpo |
| `lib/stream.ts` | vocabulário de erros completo com flag `operator` (mensagem genérica em produção) |
| `app/api/chat/route.ts` | try/catch global, `slow_down` para o limitador próprio, `stopped` ao parar, resposta vazia = erro, fallback logado, mensagens seguras |

**Arquivos novos** (copie):

| Arquivo | Função |
|---|---|
| `lib/auth.ts` | `NEXT_COOKIE`, `safeNext()`, mensagens de erro de login, `friendlyAuthMessage()` |
| `app/error.tsx` | erro em página pública (com "Try again") |
| `app/global-error.tsx` | último recurso, com estilos inline |
| `app/not-found.tsx` | 404 na identidade Aura (chat inexistente cai aqui) |
| `app/app/error.tsx` | erro dentro do app mantendo a sidebar |
| `app/app/loading.tsx` | estado de carregamento das telas do app |
| `supabase/migrations/2026-09-09_usage_count_ok_only.sql` | rode no SQL Editor se o schema já estava aplicado |

**Edições pontuais** — diff completo em `docs/CHANGES.diff` (`git apply docs/CHANGES.diff` na raiz do projeto, ou aplique à mão):

| Arquivo | Resumo |
|---|---|
| `components/app/ChatView.tsx` | 401 → `/login?next=`; botões "New chat" (contexto) e "Sign in" (sessão); "Use Aura Auto" só quando não está em Auto; auto-scroll só se você está perto do fim |
| `components/app/CompareView.tsx` | snapshot dos modelos do resultado; Stop mantém o parcial e marca "stopped"; síntese trunca cada resposta em 6 000 chars; "Try again" na síntese; 401 → login |
| `components/app/Sidebar.tsx` | toasts quando carregar/renomear/arquivar/apagar falha; sign out não quebra se a rede cair |
| `app/app/settings/SettingsActions.tsx` | try/catch no delete; sign out tolerante |
| `supabase/schema.sql` | `bump_usage` conta só `status = 'ok'` |
| `app/layout.tsx` | `metadataBase` tolerante a URL sem `https://` (usa `VERCEL_PROJECT_PRODUCTION_URL` como reserva) |
| `next.config.ts` | `poweredByHeader: false` + headers de segurança |
| `.env.example` | comentários; sem mudança de nomes |
| `README.md` | passo 6 (template do e-mail), padrão de Redirect URL para previews, deploy com `maxDuration = 120`, 2 itens novos no checklist |

---

## Detalhes por prioridade

### 1–2. Autenticação (e-mail + Google, localhost e Vercel)

**Fluxo agora**

```
Google:  /login → Supabase → Google → Supabase → /auth/callback?code=…&next=/app → sessão → /app
E-mail:  /login grava cookie aura_next (15 min) → Supabase envia e-mail
         template recomendado: {{ .RedirectTo }}?token_hash=…&type=email
         → /auth/callback?token_hash=…&type=email → verifyOtp → sessão → destino do cookie (ou /app)
         template padrão:      Supabase verifica → /auth/callback?code=… (só funciona no mesmo navegador)
Erro:    /auth/callback?error=access_denied&error_code=otp_expired → /login?error=expired
```

**Configuração obrigatória no Supabase** (sem isso o login por e-mail continua frágil):

1. *Authentication → Email Templates → Magic Link*: link `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email`.
2. *Authentication → URL Configuration → Redirect URLs*: `http://localhost:3000/auth/callback`, `https://SEU-DOMINIO/auth/callback` e `https://*-SEU-TIME.vercel.app/auth/callback`.
3. *Site URL*: `https://SEU-DOMINIO` em produção.
4. Google Cloud → OAuth client → *Authorized redirect URI*: `https://<project-ref>.supabase.co/auth/v1/callback` (é o do Supabase, não o seu).

**Por que `emailRedirectTo` não tem `?next=`:** o template acrescenta `?token_hash=`; se a URL já tivesse query string, o link ficaria malformado. O destino viaja no cookie `aura_next`.

**Mensagens que o usuário vê** (`lib/auth.ts`): link expirado, link já usado, "abra no mesmo navegador" (quando o template padrão é usado em outro dispositivo), rate limit do Supabase ("wait a minute"), provider Google não habilitado, sign-ups fechados.

### 3. `/api/chat` e OpenRouter

| Situação | Antes | Agora |
|---|---|---|
| Provider não responde | esperava até o limite da função | `timeout` em 45 s sem 1º token / 30 s sem novo chunk; mensagem "The model took too long", botão Retry + Use Aura Auto |
| 402 sem créditos | usuário via "The provider account needs credits… Check OPENROUTER_API_KEY" | usuário vê "Aura is temporarily unavailable. Please try again in a few minutes."; log: `[aura][ALERT] credits (402): …` |
| 401 chave inválida / env ausente | idem | idem (`auth` / `not_configured`) |
| Modelo inexistente (400/404) em Auto/Fast/Think | fallback para `openrouter/auto` | igual, agora com `console.warn` explicando |
| Contexto longo demais | "Model unavailable" (e fallback inútil) | `context_length` + botão "New chat" |
| Conteúdo bloqueado pelo provider (403 moderation) | "Provider authentication failed" | `blocked`: "The provider declined this request. Rephrase…" |
| Stream com JSON malformado | linha ignorada (ok) | igual, e erro dentro de `choices[0].error` também é capturado |
| Resposta vazia (0 tokens, sem erro) | salvava "done" sem texto | `empty` → erro retryable, nada salvo |
| Usuário clica Stop | `status=error, error_code=failed` | `error_code=stopped`, parcial salvo no histórico, sem card de erro |
| Exceção inesperada (Supabase fora, bug) | 500 do Next, sem JSON, frontend mostrava "Request failed" | `service_unavailable` (503) ou `failed` (500) sempre em JSON; frontend mostra mensagem certa |
| Schema não aplicado | "Could not create the chat" | em dev: "Database not set up: run supabase/schema.sql"; em prod: "Database is not ready" |
| Sessão expirada no meio | "Request failed" | 401 → redireciona para `/login?next=` |

`maxDuration` subiu de 60 para 120 s. Confirme o limite do seu plano Vercel (Hobby com Fluid Compute aceita; se o build reclamar, volte para 60).

### 4. Auto, manual, Compare, histórico

Revisei `lib/router.ts`, `ModelMenu`, `Composer`, `Message`, `Sidebar`, `app/app/c/[chatId]`. Sem erro de lógica nos caminhos principais. Pontos conhecidos que **não** mudei (não são bugs, são decisões):

- *Regenerate* / *Try another model* adiciona uma nova resposta abaixo da anterior (o histórico mantém as duas). Ao recarregar, as duas aparecem. Se preferir substituir, é uma mudança de produto, não de estabilidade.
- Ao recarregar um chat, o cabeçalho da resposta mostra o modo do **chat** (`chats.mode`), não o de cada mensagem. Se você usou "Try another model", a resposta manual aparece como "Aura Auto / Model: X" após reload. Cosmético; corrigir exige coluna nova em `messages`.
- Compare não salva no histórico (a UI já avisa).

### 5–6. Erros e estados no frontend

- Nenhuma mensagem exibe stack trace: `error.tsx` mostra só título + `digest` (código curto que você encontra no log da Vercel).
- Em produção, o Next já não mostra o overlay vermelho; o que aparecia era a tela branca "Application error". Agora é a tela da Aura com "Try again".
- Estados cobertos: enviando link (botão "Sending link…" + campo desabilitado), link enviado (reenviar com contador), chat vazio (sugestões), roteando (Analyzing → Selecting → Using), streaming (caret + Stop), erro (card com ações), colunas do Compare (Thinking… / stopped / No answer.), sidebar vazia / sem resultado da busca / falha ao carregar (toast), carregando tela do app (`loading.tsx`).

### 7. Segurança e variáveis

- `OPENROUTER_API_KEY` só é lida em `lib/openrouter.ts` (`import "server-only"` impede import em client component em tempo de build).
- `SUPABASE_SERVICE_ROLE_KEY` só em `app/api/account/delete/route.ts`; opcional.
- RLS: todas as tabelas com política `auth.uid() = user_id`; `usage` e `subscriptions` só leitura pelo usuário; triggers são `security definer`. `waitlist` aceita insert anônimo (intencional) e nada mais.
- Headers: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`. Sem CSP por enquanto (Next + fontes + inline styles do `global-error` tornam CSP estrita trabalhosa; fica para depois do beta).
- Variáveis: os quatro nomes obrigatórios não mudaram. Em produção, `NEXT_PUBLIC_SITE_URL` precisa começar com `https://`; se esquecer, o `siteUrl()` corrige em vez de derrubar o build.

**Ficou de fora (conscientemente):** rate limit por IP na `/api/waitlist` (spam possível; a chave única de e-mail limita o dano), CSP, alerta automático quando `[aura][ALERT]` aparece no log, e testes automatizados. Todos entram no checklist abaixo como itens manuais.

---

## Checklist "Ready for Beta"

Marque tudo antes de mandar o link para a primeira pessoa de fora.

**Build e ambiente**
- [ ] `npm install` e `npm run build` passam localmente sem erro (corrigir qualquer erro de tipo antes de seguir).
- [ ] `npm run models:check` mostra `OK` em todos os ids (o catálogo do OpenRouter muda toda semana).
- [ ] `.env.local` com as 4 variáveis obrigatórias; `SUPABASE_SERVICE_ROLE_KEY` só se quiser "Delete account" funcionando.
- [ ] `git status` não mostra `.env.local` (está no `.gitignore`).

**Supabase**
- [ ] `supabase/schema.sql` aplicado; se já estava, rodar `supabase/migrations/2026-09-09_usage_count_ok_only.sql`.
- [ ] Template *Magic Link* alterado para `token_hash`.
- [ ] Redirect URLs: localhost, produção e padrão de preview da Vercel.
- [ ] Site URL = domínio de produção.
- [ ] Google provider habilitado com Client ID/Secret; redirect URI no Google apontando para o Supabase.
- [ ] Criar um usuário de teste e conferir que apareceu em `profiles` e `subscriptions` (trigger).

**Login (testar em localhost e depois na URL de produção)**
- [ ] Google: entra e cai em `/app`.
- [ ] E-mail: link chega em menos de 1 min; abrir **no celular** (outro dispositivo) → entra.
- [ ] Abrir o mesmo link de novo → `/login` com "no longer valid".
- [ ] Esperar o link expirar (ou usar um antigo) → "has expired".
- [ ] `/login?next=/app/compare` → após entrar, cai em `/app/compare`.
- [ ] `/login?next=//evil.com` → cai em `/app` (não redireciona para fora).
- [ ] Pedir 2 links em menos de 60 s → mensagem "Too many attempts" e botão de reenvio com contador.
- [ ] Sign out (sidebar e Settings) → volta para `/` e `/app` redireciona para `/login`.
- [ ] Sessão expirada: apagar o cookie `sb-*` no DevTools e enviar mensagem → vai para `/login?next=`.

**Chat / Auto / manual**
- [ ] Mensagem simples → Fast model; "Write a Python function…" → coding model; texto longo/analítico → reasoning model (ver cabeçalho "Model:").
- [ ] Fast e Think forçam o tier certo; escolher Claude/Gemini manualmente aparece como "Manual".
- [ ] Streaming visível; Stop no meio mantém o texto parcial e não mostra erro; `model_requests.error_code = 'stopped'`.
- [ ] Regenerate e Try another model produzem nova resposta; Like/Dislike gravam em `feedback`.
- [ ] Recarregar o chat: mensagens e título na sidebar; rename, archive, delete funcionam; `/app/c/<uuid inexistente>` → página "doesn't exist".
- [ ] 9 mensagens em 1 minuto → "Too many requests"; 41ª do dia → "Daily limit reached" (ou reduza `dailyRequests` em `lib/plans.ts` para testar rápido).

**Falhas simuladas (obrigatório — é onde o beta quebra)**
- [ ] `OPENROUTER_API_KEY` inválida → "Aura is temporarily unavailable" na UI; `[aura][ALERT] auth` no log.
- [ ] Conta OpenRouter com US$ 0 → mesma mensagem; `[aura][ALERT] credits`.
- [ ] Trocar um `openRouterId` do catálogo por um id falso → em Auto: fallback para `openrouter/auto` com chip "fallback"; em manual: "Model unavailable" + botão "Use Aura Auto".
- [ ] Colar ~30 k caracteres → "Your message is too long" (413) sem travar a UI.
- [ ] Desligar o Wi-Fi durante o streaming → "Connection lost. Check your internet and retry." + Retry.
- [ ] Derrubar as variáveis do Supabase na Vercel (preview) → landing continua abrindo; `/app` mostra "Sign-in is not available right now".

**Compare**
- [ ] 3 modelos em paralelo; cards com swipe no celular; Stop marca "stopped" e mantém o parcial.
- [ ] Create Aura Answer só habilita com 2+ respostas; síntese com respostas longas não dá 413; erro na síntese mostra "Try again".
- [ ] Mudar a seleção depois do resultado não bagunça as colunas.

**Produção (Vercel)**
- [ ] Env vars coladas, secrets marcadas como *Sensitive*, `NEXT_PUBLIC_SITE_URL` com `https://`.
- [ ] Deploy verde; `/api/chat` não estoura o `maxDuration` do plano (teste uma pergunta longa em Think).
- [ ] Rodar o checklist de login **na URL de produção**, incluindo e-mail aberto no celular.
- [ ] Abrir uma rota inexistente → 404 da Aura; forçar um erro (ex.: chat de outro usuário via URL) → 404, não 500.
- [ ] Logs da Vercel: filtrar `[aura][ALERT]` uma vez por dia durante o beta (ou configurar alerta por log drain).
- [ ] PWA: "Adicionar à tela inicial" no iPhone e Android abre em `/app`.

**Antes de convidar gente**
- [ ] Definir quem recebe o `[aura][ALERT]` e o que faz (recarregar créditos no OpenRouter é a causa nº 1).
- [ ] Limite diário do Free (40) faz sentido para o custo que você aceita por usuário/dia? Ajuste em `lib/plans.ts`.
- [ ] Texto de privacidade/termos mínimo na landing (LGPD): o que é guardado, como exportar e apagar (Settings já faz os dois).
- [ ] Waitlist: decidir se aceita spam por enquanto ou adiciona reCAPTCHA/turnstile (não incluído).
