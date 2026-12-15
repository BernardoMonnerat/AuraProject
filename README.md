# AURA — One AI. Multiple minds.

> **Programador assumindo o projeto: comece por [`docs/HANDOFF.md`](docs/HANDOFF.md).**

Interface única para vários modelos de IA. Next.js 15 (App Router) + TypeScript + Tailwind + Supabase (Auth e banco) + OpenRouter (camada multi-modelo, chave só no servidor).

> Estado: MVP completo, revisado para beta (`docs/REVISAO-BETA.md`) e redesenhado (`docs/REDESIGN.md`), **ainda não compilado** (o ambiente onde foi gerado não tinha acesso à internet para `npm install`). O primeiro `npm run build` pode apontar 2–3 ajustes pequenos de tipo. Corrija e siga.

---

## O que está pronto

| Área | Status |
|---|---|
| Landing page (hero com convergência de modelos, seções, preços, waitlist) | Pronto |
| Login (Google + magic link por e-mail) | Pronto (Apple = *Coming soon*) |
| Chat com streaming | Pronto |
| Aura Auto (router por regras) com animação *Analyzing → Selecting → Using* | Pronto |
| Escolha manual de modelo (GPT, Claude, Gemini, Grok, Llama, Mistral) | Pronto |
| Histórico (rename, archive, delete, busca, agrupamento por dia) | Pronto (share = *Coming soon*) |
| Compare (até 3 modelos) + *Create Aura Answer* (síntese) | Pronto |
| Usage tracking (tokens, custo estimado, latência, status) | Pronto |
| Rate limit por plano (Free: 8/min, 40/dia) | Pronto |
| Export de dados e exclusão de conta (LGPD) | Pronto |
| Mobile (drawer, input fixo, compare em cards) + manifest PWA | Pronto |
| Council, Projects, Aura Creative, Attach, Web search, Create image | *Coming soon* na UI |
| Landing redesenhada (constelação, Synthesis, capacidades, Creative) + app redesenhado | Pronto — ver `docs/REDESIGN.md` |

---

## Estrutura

```
app/                  rotas (landing, login, /app, /api)
  api/chat            POST — streaming NDJSON (meta → delta → done | error)
  api/waitlist        POST — early access
  api/account/*       export (JSON) e delete
components/           landing/, app/ (chat, compare, sidebar…), ui/, brand/
lib/
  models.catalog.json ÚNICA fonte de verdade dos modelos e ids OpenRouter
  router.ts           routeTask(): classifica a tarefa e escolhe o modelo
  openrouter.ts       cliente server-only + mapeamento de erros
  stream.ts           contrato de eventos do streaming
  plans.ts            limites por plano
supabase/schema.sql   tabelas, triggers e RLS
scripts/check-models  valida os ids do catálogo contra a API pública do OpenRouter
docs/PROMPT-MELHORADO.md  o prompt revisado (decisões, escopo, critérios de aceite)
```

---

## Setup em 5 passos

### 1. Supabase (Auth + banco)

1. Crie um projeto em https://supabase.com/dashboard.
2. **SQL Editor → New query** → cole o conteúdo de `supabase/schema.sql` → Run. Isso cria as tabelas, o trigger que gera `profiles` + `subscriptions` a cada novo usuário, e as políticas RLS. O arquivo já inclui todas as migrações; num banco que já existe, rode só as de `supabase/migrations/` que faltam, em ordem de nome.
3. **Authentication → Providers → Email**: deixe habilitado (magic link).
4. **Authentication → Providers → Google**: habilite. Você precisa de um *OAuth Client ID* do Google Cloud (https://console.cloud.google.com/apis/credentials → Create credentials → OAuth client ID → Web application). No Google, adicione como *Authorized redirect URI*:
   `https://<project-ref>.supabase.co/auth/v1/callback`
   (o `<project-ref>` aparece na URL do seu projeto Supabase). Cole Client ID e Secret no Supabase.
5. **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (em produção: `https://seu-dominio.com`)
   - Redirect URLs: `http://localhost:3000/auth/callback` e, para produção, `https://seu-dominio.com/auth/callback`. Para os previews da Vercel, adicione também o padrão `https://*-<seu-time>.vercel.app/auth/callback`.
6. **Authentication → Email Templates → Magic Link** — troque o link do template por:
   ```html
   <p>Seu código da Aura: <strong>{{ .Token }}</strong></p>
   <p><a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email">Ou toque aqui para entrar</a></p>
   ```
   Faça o mesmo em **Confirm signup** (é o e-mail de quem entra pela primeira vez). **Sem `{{ .Token }}` nos dois, o código não chega** e só o link funciona.
   Por quê: com o template padrão o link só funciona **no mesmo navegador** que pediu o e-mail (fluxo PKCE). Com `token_hash`, o link funciona em qualquer dispositivo — pedir no computador e abrir no celular. O callback aceita os dois formatos, então nada quebra se você esquecer; só fica menos confiável.
7. **Authentication → Sign In / Providers → Multi-Factor → TOTP (App Authenticator)**: deixe *Enabled* (cadastrar e verificar). É a verificação em duas etapas de Configurações → Segurança.
8. Recomendado também: **Authentication → Providers → Email → "Email OTP Expiration"** em 3600 s (1 h), **código de 6 números** (*Email OTP Length*) e desabilitar "Confirm email" se quiser entrada sem passo extra.

**Variáveis:** `Project Settings → API`

| Onde criar | Variável | Onde colocar | Como testar |
|---|---|---|---|
| Supabase → Project Settings → API → *Project URL* | `NEXT_PUBLIC_SUPABASE_URL` | `.env.local` | Abrir `/login`, entrar por e-mail; ver linha nova em `auth.users` e em `profiles` |
| Supabase → Project Settings → API → *anon public* | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `.env.local` | idem |
| Supabase → Project Settings → API → *service_role* (recomendada em produção) | `SUPABASE_SERVICE_ROLE_KEY` | `.env.local` (**nunca** com prefixo `NEXT_PUBLIC_`) | Settings → *Delete account* funciona; `model_requests` ganha linhas `pending` durante cada resposta. Sem ela, o botão avisa que não está configurado e o limite de requests simultâneos fica desligado |

### 2. OpenRouter (modelos)

| Onde criar | Variável | Onde colocar | Como testar |
|---|---|---|---|
| https://openrouter.ai/settings/keys → *Create key* (e coloque créditos em https://openrouter.ai/settings/credits) | `OPENROUTER_API_KEY` | `.env.local` | Enviar uma mensagem no chat. Sem a chave, o chat responde "Model unavailable" com o código `auth` |

Antes de testar o chat, valide os ids do catálogo (o catálogo do OpenRouter muda toda semana):

```bash
npm run models:check
```

Se aparecer `MISSING`, abra https://openrouter.ai/models, copie o id atual e atualize `lib/models.catalog.json`. Nada mais precisa mudar.

### 3. Variáveis de ambiente

```bash
cp .env.example .env.local
# preencha as 4 obrigatórias: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_SITE_URL, OPENROUTER_API_KEY
```

### 4. Rodar

```bash
npm install
npm run dev
# http://localhost:3000
```

### Testes de ponta a ponta sem chaves (simulação local)

A pasta `simulacao/` sobe o app de produção com imitações locais do Supabase, da OpenRouter, do Mercado Pago, do fal, do WhatsApp e do Resend (sem Docker e sem nenhuma chave real) e roda 59 cenários de ponta a ponta:

```bash
node simulacao/subir.mjs --zerar          # terminal 1 (fica rodando)
node simulacao/app.mjs build && node simulacao/app.mjs start   # terminal 2 (porta 3200)
node simulacao/testes/rodar.mjs           # terminal 3
node simulacao/descer.mjs                 # desliga tudo
```

Detalhes, portas e limitações (o que a imitação não prova sobre os serviços reais) em `simulacao/README.md`.

### 5. Checklist de teste (10 minutos)

1. `/` carrega; a animação de convergência aparece; o formulário de waitlist grava em `waitlist` (2ª tentativa com o mesmo e-mail → "already on the list").
2. `/login` → Google **e** e-mail funcionam; após entrar você cai em `/app`. Abra o link do e-mail em outro navegador/celular: deve entrar mesmo assim. Abra o mesmo link uma segunda vez: `/login` mostra "no longer valid".
3. `/app` → enviar "Explain quantum computing simply" → animação *Analyzing task… → Selecting intelligence… → Using [modelo]* → texto em streaming → cabeçalho "Aura Auto · Model: …".
4. Enviar "Write a Python function that parses CSV" → o router deve escolher o modelo de coding.
5. Menu **Auto ▼** → escolher Claude → responder → cabeçalho mostra o modelo manual.
6. *Try another model* e *Regenerate* funcionam; *Like/Dislike* grava em `feedback`.
7. Recarregar a página: o chat aparece na sidebar (Today) com título automático; rename/archive/delete funcionam.
8. `/app/compare` → 3 modelos → 3 colunas (cards com swipe no celular) → *Create Aura Answer* gera a síntese.
9. `/app/models` mostra o catálogo com a disponibilidade real (verde/cinza).
10. Tabela `model_requests` tem tokens, custo estimado, latência e status a cada resposta; `usage` soma por dia.
11. 9ª mensagem dentro de 1 minuto → "Too many requests" (Free).
13. Troque `OPENROUTER_API_KEY` por um valor inválido e reinicie: o chat mostra "Aura is temporarily unavailable" (em produção) e o log do servidor mostra `[aura][ALERT] auth`.
14. Acesse `/app/c/00000000-0000-0000-0000-000000000000` → página "This page doesn’t exist" (não a tela padrão do Next).
12. Settings → *Export my data* baixa um JSON.

---

## Deploy (Vercel)

1. Suba o repositório no GitHub e importe na Vercel.
2. Em *Environment Variables* cole as mesmas do `.env.local`, trocando `NEXT_PUBLIC_SITE_URL` pela URL final (com `https://`). Marque `OPENROUTER_API_KEY` e `SUPABASE_SERVICE_ROLE_KEY` como *Sensitive*.
3. No Supabase, adicione `https://<sua-url>/auth/callback` em *Redirect URLs* e atualize o *Site URL* para `https://<sua-url>`.
4. Deploy. `api/chat` roda em runtime Node com `maxDuration = 120` (confira o limite do seu plano Vercel; Hobby com Fluid Compute aceita).
5. Depois do primeiro deploy, rode o checklist de teste acima **na URL de produção**, incluindo o login por e-mail abrindo o link no celular.
6. Em *Logs* da Vercel, filtre por `[aura][ALERT]`: é o que aparece quando a chave do OpenRouter falha ou os créditos acabam. Configure um alerta (ou olhe todo dia durante o beta).

---

## Segurança

Leia antes do beta público: `docs/SECURITY-AUDIT.md` (achados e correções), `docs/THREAT-MODEL.md` e `docs/SECURITY-CHECKLIST.md` (configuração manual Supabase/Vercel/OpenRouter/GitHub, chave exposta, lançamento). Revisão mais recente: `docs/AUDITORIA-SEGURANCA-2026-12.md` (versões 1.6.1 e 1.6.2, esta com os defeitos achados pela simulação local). Banco que já existe precisa das migrações `2026-12-15` a `2026-12-23` (`supabase/migrations/`). Em produção, defina `SUPABASE_SERVICE_ROLE_KEY` (só no servidor): a lista de espera, a exclusão de conta, os limites, o Studio e os pagamentos dependem dela.

Contas com verificação em duas etapas: sem o código do aplicativo, nenhuma rota (`createClient`) nem o próprio banco (regra `exige_segundo_fator`) entrega dados. Quem perde o celular usa um código de recuperação; perdeu os dois, o dono do projeto confirma a identidade da pessoa e apaga o fator em *Supabase → Authentication → Users*.

**Pagamentos:** o aviso do Mercado Pago entra em `fila_pagamentos` e é respondido na hora; `lib/pagamentos.ts` processa depois e grava tudo numa transação só (`aplicar_pagamento`). Para ver o que ficou preso: `select * from fila_pagamentos where estado <> 'feito'`. Estado `falhou` (14 tentativas) também aparece no log como `[aura][ALERT] pagamento_desistiu`; para tentar de novo, `select enfileirar_pagamento(tipo, ref_id)`.

## Logos dos provedores

Os símbolos das IAs ficam em `public/providers/<id>.svg` (`openai`, `anthropic`, `google`, `xai`, `meta`, `mistral`). Cada arquivo é o símbolo do **produto** que aparece no site: GPT, Claude, Gemini, Grok, Meta (Llama) e Mistral. Os SVGs vieram do pacote `@lobehub/icons-static-svg` 1.107.0 (MIT), sem o `width`/`height` de 1em; as marcas são das próprias empresas.

Hoje os símbolos aparecem só na faixa "As mentes que trabalham para você" da página inicial (`<ProviderMark logo />`), numa bolinha branca (GPT e Grok são pretos e sumiriam no tema escuro). No resto do app continuam os monogramas neutros. Para usar o símbolo em todo lugar, mude `officialLogo: true` em `lib/providers.ts`. Respeite as diretrizes de uso de cada marca.

## Texto da landing em português

Todo o texto da landing está em `lib/landing-copy.ts`. Traduza esse arquivo e a landing inteira muda; o app continua em inglês (strings distribuídas nos componentes).

## Notas importantes

- **Segurança:** a chave do OpenRouter só existe no servidor (`lib/openrouter.ts` é `server-only`). Todo acesso ao banco passa por RLS: cada usuário só enxerga as próprias linhas.
- **Honestidade:** a UI não afirma parceria. Os símbolos das IAs aparecem só para identificar cada uma, na faixa da página inicial. Os "traits" dos modelos são descrições editoriais, não benchmarks. O disclaimer está no footer e na página de modelos.
- **Versão do Next:** fixada em `^15`. O Next 16 renomeou `middleware.ts` → `proxy.ts`; se atualizar, renomeie o arquivo.
- **Planos:** Pro e Business aparecem como *Coming soon*. Os limites ficam em `lib/plans.ts`; o `EARLY_ACCESS = true` libera modelos premium no Free enquanto você aprende o que as pessoas usam. Cobrança (Stripe) ainda não está conectada.
- **Council / anexos / web search / imagens:** aparecem como *Coming soon*. A arquitetura já recebe `kind` e `attachments` no router para quando você ligar.
