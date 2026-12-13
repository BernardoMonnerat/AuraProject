# AURA — Passagem de bastão para o programador

**Para:** o programador que vai assumir o projeto
**De:** Guilherme Fajardo (fundador), com o histórico de construção feito junto com o Claude
**Data:** 09/12/2026
**Repositório:** este. Primeiro commit `fc207cb` + commit de passagem (este documento, os briefings e um ajuste na waitlist)

Leia este arquivo primeiro. Ele diz o que existe, em que estado está de verdade, o que bloqueia o lançamento e por onde começar. Os outros documentos em `docs/` aprofundam cada parte.

---

## 1. O que é, em um parágrafo

AURA é uma interface única de IA: o usuário conversa com "a Aura", e por trás ela escolhe entre vários modelos (GPT, Claude, Gemini, Grok, Llama, Mistral) via **OpenRouter**. Tem três recursos centrais: **Aura Auto** (roteamento automático por tipo de tarefa), **Compare** (a mesma pergunta para até 3 modelos lado a lado) e **Aura Synthesis** (um modelo-juiz junta as melhores partes das respostas). Stack: **Next.js 15 (App Router) + TypeScript + Tailwind 3 + Supabase (Auth + Postgres com RLS) + OpenRouter**, pensado para deploy na **Vercel**.

---

## 2. Estado real — leia antes de qualquer coisa

> **O código nunca foi compilado.** Todo o projeto foi escrito em um ambiente sem acesso ao registro do npm, então `npm install`, `npm run build`, `npm audit` e o app rodando **nunca aconteceram**. Isso continuou verdade nesta passagem (tentei de novo em 09/12; o registro não estava acessível).

O que foi verificado sem compilar:
- Todos os 71 arquivos `.ts/.tsx` passaram pelo parser oficial do TypeScript **sem erro de sintaxe** (JSX incluso). Isso não é checagem de tipos.
- Todos os imports `@/…` resolvem para arquivos existentes; exports nomeados batem.
- Nenhum componente client importa módulo `server-only`; nenhuma chave secreta é lida fora do servidor.
- JSONs válidos; tags JSX pareadas; tokens Tailwind usados estão definidos.

**O que esperar no primeiro `npm run build`:** alguns erros de tipo pequenos (o histórico de projetos desse tamanho escritos sem compilar sugere de 2 a 10). Candidatos prováveis estão na seção 8. Nenhum é de arquitetura.

**Não existe `package-lock.json`.** O primeiro `npm install` vai gerá-lo; commite.

---

## 3. Primeiro dia — ordem sugerida

1. `npm install` → commit do `package-lock.json`.
2. `npm run typecheck` e `npm run build` → corrigir o que aparecer.
3. Criar um projeto Supabase de desenvolvimento e rodar `supabase/schema.sql` no SQL Editor. Ele inclui todas as migrações de `supabase/migrations/` (conferido em 2026-12-12: um banco novo só com ele sai idêntico a schema antigo + todas as migrações). Banco que já existe: rode só as migrações que faltam, em ordem de nome.
4. Copiar `.env.example` para `.env.local` e preencher (seção 6).
5. Criar uma chave OpenRouter **nova** com limite de crédito (seção 9, item 1) → `npm run models:check` → atualizar `lib/models.catalog.json` se algum ID tiver mudado.
6. `npm run dev` → percorrer o roteiro de teste de `README.md` ("Checklist de teste") e a seção "Falhas simuladas" de `docs/REVISAO-BETA.md`.
7. `npm audit` → tratar High/Critical **sem** `--force`.

---

## 4. Arquitetura

```
Navegador ──cookie de sessão Supabase, JSON, same-origin──▶ Next.js (Vercel)
                                                            │
      páginas: /  /login  /app/*            route handlers: /api/chat  /api/waitlist  /api/account/{export,delete}
                                                            │
                         ┌──────────────── JWT do usuário (RLS) ───────────────▶ Supabase Postgres
                         ├──────── service role, sempre filtrado por user_id ──▶ Supabase (ledger, apagar conta)
                         └──────── OPENROUTER_API_KEY (só servidor) ───────────▶ OpenRouter ──▶ modelo
```

Princípio que atravessa o código: **o servidor não confia em nada que o navegador diz** sobre identidade, plano, limites, modelo ou custo. Plano vem de `subscriptions`; modelo vem de uma allowlist; limites vêm de `lib/plans.ts`.

### Mapa de pastas

| Caminho | O que tem |
|---|---|
| `app/page.tsx` + `components/landing/*` | Landing pública (hero com a "constelação", Aura Auto, Compare/Synthesis, capacidades, Creative, preços, waitlist). Todo o texto em `lib/landing-copy.ts` |
| `app/login/*`, `app/auth/callback/route.ts` | Login Google + magic link; callback aceita `token_hash`, `code` e erros do Supabase |
| `middleware.ts` + `lib/supabase/middleware.ts` | Renova sessão; protege `/app`, `/api/chat`, `/api/account`. Nunca lança erro |
| `app/app/*` + `components/app/*` | O app: chat, histórico, Compare, Minds (catálogo), Creative/Projects (em breve), Settings, Upgrade |
| `app/api/chat/route.ts` | **A rota mais importante e mais cara.** Valida, aplica limites, roteia, faz streaming NDJSON, grava histórico e ledger |
| `lib/router.ts` | `classifyTask()` por regex (EN/PT) + `routeTask()` → categoria → tier → modelo |
| `lib/models.catalog.json` + `lib/models.ts` | Fonte única dos modelos (allowlist). IDs OpenRouter, tiers, traits editoriais |
| `lib/openrouter.ts` | Cliente server-only: SSE, timeouts (45 s 1º token / 30 s ocioso), mapa de erros, teto de `max_tokens` |
| `lib/stream.ts` | Contrato NDJSON (`meta`/`delta`/`done`/`error`) + vocabulário de erros mostrado ao usuário |
| `lib/plans.ts` | **Todos os limites financeiros** por plano (Free/Pro/Business) |
| `lib/env.ts`, `log.ts`, `ratelimit.ts`, `security.ts`, `validate.ts` | Validação de env, log com redação de segredos, limitador em memória, checagem de origem, validação de payload |
| `lib/providers.ts` + `components/ui/ProviderMark.tsx` | Registro das "mentes" (monogramas neutros no app; os símbolos das IAs em `public/providers/` aparecem na faixa da página inicial com `<ProviderMark logo />`) |
| `components/ui/Markdown.tsx` | Renderização segura da resposta do modelo (sem HTML cru, links filtrados) |
| `supabase/schema.sql` | Schema completo, triggers, RLS, privilégios — para projeto novo (inclui todas as migrações) |
| `supabase/migrations/*` | Para banco que já existe: aplicar as que faltam, em ordem de nome; idempotentes e não destrutivas. Toda migração nova também entra no fim do `schema.sql` |
| `scripts/check-models.mjs` | Confere os IDs do catálogo contra a lista pública do OpenRouter |

### Ciclo de uma mensagem (`POST /api/chat`)

1. Checa origem, `Content-Type: application/json`, tamanho do corpo (512 KB).
2. Sessão Supabase obrigatória (401 se não houver).
3. Payload estrito: chaves desconhecidas → 400; `mode` fora da allowlist vira `auto`.
4. Limite de rajada em memória (6 req / 5 s por usuário).
5. Plano lido do banco → limite por minuto, requests simultâneas (linhas `pending`), limite diário de requests **e** de custo em USD.
6. Histórico do chat (RLS garante que é do usuário) cortado pelo orçamento de contexto do plano.
7. `routeTask()` → bloqueio de modelo premium por plano → cria chat/mensagem do usuário.
8. Abre linha `pending` em `model_requests` (service role) → streaming do OpenRouter → um fallback para `openrouter/auto` se o modelo sumiu (nunca em modo manual).
9. Grava resposta, fecha o ledger (tokens, custo, latência, status) → trigger atualiza `usage`.

**Contrato de streaming:** resposta `application/x-ndjson`, uma linha JSON por evento: `meta` (modelo escolhido e motivo) → vários `delta` (texto) → `done` **ou** `error`. Erros antes do stream voltam como JSON normal `{ error: { code, message, suggestion, retryable } }`.

---

## 5. Banco de dados (Supabase)

| Tabela | Para quê | Quem escreve |
|---|---|---|
| `profiles` | e-mail, nome, avatar | trigger `handle_new_user` |
| `subscriptions` | plano (`free`/`pro`/`business`), campos prontos para Stripe | trigger no cadastro; **cliente não escreve** |
| `chats` | conversas | usuário (RLS) |
| `messages` | mensagens; insert só em chat do próprio usuário; ninguém altera pelo navegador | usuário (RLS, só insert/delete) |
| `model_requests` | ledger: 1 linha por chamada ao OpenRouter (`pending`/`ok`/`parado`/`error`, tokens, custo, latência); `ok` e `parado` (resposta interrompida depois de já ter vindo texto) contam na cota | servidor (service role); cliente só insere com valores ≥ 0 |
| `usage` | rollup diário por usuário | só trigger `bump_usage` |
| `feedback` | like/dislike, só em mensagem própria | usuário (RLS) |
| `waitlist` | formulário público | só o servidor (`/api/waitlist` com service role); anon não lê nem grava |

Tabelas de recursos novos (equipes, WhatsApp, visitantes, Studio, registros de acesso, pagamentos do Mercado Pago) ficam no fim do `schema.sql`, cada uma com a migração de origem. Todas têm RLS; as internas (`pagamentos_mp`, `assinaturas_mp`, `whatsapp_tentativas`, `uso_visitantes`, `registros_acesso`) não têm acesso nenhum pelo navegador. Em `studio_videos` a conta só lê as colunas que a interface usa (sem custo, prompt final nem endereços da fila do fal).

Todas as tabelas com RLS por `auth.uid()`. Tudo cascateia ao apagar o usuário (LGPD).

---

## 6. Variáveis de ambiente

| Variável | Onde | Obrigatória |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | público | sim |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | público (por design) | sim |
| `NEXT_PUBLIC_SITE_URL` | público; com `https://` em produção | sim |
| `OPENROUTER_API_KEY` | **só servidor** | sim para o chat (sem ela o resto do app funciona e o chat avisa) |
| `SUPABASE_SERVICE_ROLE_KEY` | **só servidor** | obrigatória em produção: lista de espera, exclusão de conta, limites, Studio, pagamentos |
| `AURA_SAL_VISITANTE` | **só servidor** | recomendada: sal do resumo do IP dos visitantes (sem ela, derivado da service role) |
| `AURA_CONFIAR_PROXY` | **só servidor** | só fora da Vercel, com proxy confiável na frente: `1` |

A lista completa (Mercado Pago, WhatsApp, fal.ai, cron) está no `.env.example`. `NEXT_PUBLIC_SUPABASE_URL` também precisa existir no `next build`: a CSP só libera esse projeto Supabase.

Nunca prefixar as duas últimas com `NEXT_PUBLIC_`. `.gitignore` já ignora `.env` e `.env.*` (menos `.env.example`).

---

## 7. O que está pronto e o que é "em breve"

**Implementado (falta só validar rodando):** landing completa com waitlist · login Google + magic link (inclusive entre dispositivos) · chat com streaming · Aura Auto · presets Fast/Think · escolha manual entre 9 modelos · Regenerate · "Try another mind" · Compare até 3 · Aura Synthesis · histórico (busca, renomear, arquivar, apagar, grupos por data) · like/dislike · ledger de uso (tokens, custo, latência) · limites por minuto/dia/custo/simultâneas · exportar dados · apagar conta · páginas Minds/Settings/Upgrade · telas de erro/404/loading · PWA manifest · layout mobile com drawer · cabeçalhos de segurança (CSP/HSTS em produção).

**Marcado "Coming soon" na interface (não existe backend):** Council · anexar/analisar arquivos · busca na web · gerar imagem · Projects · Aura Creative (sites, landing pages, apps, imagens, criativos, apresentações) · compartilhar chat · login Apple · planos Pro/Business (preço e pagamento).

---

## 8. Dívidas técnicas e problemas conhecidos (honestos)

| # | Item | Impacto | Sugestão |
|---|---|---|---|
| 1 | Nunca compilado; sem lockfile | bloqueia | seção 3 |
| 2 | IDs de modelo verificados em **07/09/2026**; o catálogo do OpenRouter muda toda semana | modelos podem falhar (o Auto cai no fallback; o manual mostra erro) | `npm run models:check` e atualizar o JSON |
| 3 | Next fixado em `^15.3.1`. No Next 16 `middleware.ts` virou `proxy.ts` | upgrade exige renomear | manter 15 até o beta |
| 4 | Limitador em memória vale por instância da Vercel | não é limite global | regra de rate limit no Vercel WAF (`docs/SECURITY-CHECKLIST.md` §3) |
| 5 | CSP com `'unsafe-inline'` em scripts | defesa XSS mais fraca | CSP com nonce via middleware depois do beta |
| 6 | Sem CAPTCHA no login | spam de magic link limitado só pelo Supabase | Turnstile/hCaptcha no Supabase + passar o token no `LoginForm` |
| 7 | Regenerate/Try another empilham nova resposta (não substituem) | decisão de produto | decidir com o Guilherme |
| 8 | Após recarregar, o cabeçalho da resposta usa o modo do **chat**, não da mensagem | cosmético | coluna `mode` em `messages` |
| 9 | Compare não é salvo no histórico | a UI avisa | persistir se o produto pedir |
| 10 | Feedback só funciona depois que a resposta é salva | botão desabilitado antes | ok para o beta |
| 11 | App em inglês; só a landing tem texto centralizado | i18n | `lib/landing-copy.ts` é o modelo |
| 12 | Sem ESLint configurado, sem testes automatizados | qualidade | `next lint` + testes da rota `/api/chat` e do router |
| 13 | `ProviderChip` e `modeLabel` ficaram sem uso após o redesign | nenhum | remover ou reaproveitar |
| 14 | Pequena corrida entre contar requests do minuto e inserir | aceitável com rajada + teto de crédito no OpenRouter | contador atômico (Postgres ou Redis) se escalar |

**Candidatos prováveis a erro de tipo no primeiro build** (palpites, para economizar tempo): genéricos do `@supabase/ssr` nos `setAll` de cookies; o tipo do componente `a` passado ao `react-markdown` v10 em `components/ui/Markdown.tsx`; `useSearchParams` exigindo `Suspense` em páginas client (`/login` e `/app/compare` já têm); a variável `res!` usada após o `try/catch` em `lib/openrouter.ts`.

**Ajuste feito nesta passagem:** o formulário da waitlist não enviava o campo isca anti-bot que a API espera (`website`); agora envia (escondido de pessoas e leitores de tela).

---

## 9. Bloqueia o beta público (fora do código)

1. **Chave OpenRouter exposta.** Uma chave de desenvolvimento apareceu fora de ambiente seguro. Antes de qualquer deploy: conferir o uso dela no painel, **revogar**, criar nova **com limite de crédito**, guardar só na Vercel e no `.env.local`. Detalhes: `docs/SECURITY-CHECKLIST.md` §1.
2. **Build verde + lockfile + `npm audit` revisado.**
3. **Supabase:** schema aplicado; template de e-mail *Magic Link* trocado para `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email`; Redirect URLs; Google provider; teste de RLS com duas contas (roteiro em `SECURITY-CHECKLIST.md` §2).
4. **Vercel:** variáveis por ambiente, secrets como *Sensitive*, proteção de preview, regra de rate limit no WAF, alertas de log para `[aura][ALERT]`.
5. **Política de privacidade e termos** (mínimos) linkados no rodapé — precisa de revisão jurídica antes de operar fora do Brasil.

Resultado da auditoria de segurança: **PASS WITH REQUIRED ACTIONS** — nenhum CRITICAL/HIGH aberto no código; os itens acima são os "required actions".

---

## 10. Contexto de produto (vale saber antes de priorizar)

Existem duas direções nos briefings, e o programador deve saber das duas:

- **AURA (o que está construído):** a interface multi-modelo para o consumidor/profissional. Briefings 04, 05 e 06.
- **AURA Sales (não construído):** motor de recuperação de vendas via WhatsApp para **lojas de celular**, com piloto pago (R$ 497 / 30 dias, 5 vagas). Briefing 03 descreve a landing; ela nunca foi entregue.

Na análise estratégica do início (briefing 01 e 02), a recomendação foi que o agregador de modelos sozinho é pouco defensável e que a aposta mais forte é o vertical estreito (AURA Sales, com a Rapple Store como cliente zero). O Guilherme decidiu construir a AURA multi-modelo como base técnica e vitrine. **A decisão de prioridade é dele**; o código atual (router, ledger, limites, streaming) serve para as duas direções.

---

## 11. Índice de documentos

| Arquivo | Conteúdo |
|---|---|
| `docs/HANDOFF.md` | este documento |
| `README.md` | setup passo a passo (Supabase, OpenRouter, `.env.local`, testes, deploy) |
| `docs/PROMPT-MELHORADO.md` | especificação consolidada do MVP: escopo, regras do router, contrato de streaming, critérios de aceite |
| `simulacao/README.md` | simulação local sem chaves reais (Supabase, OpenRouter, Mercado Pago, fal, WhatsApp, Resend falsos), ajudantes de teste e prova de vida de ponta a ponta |
| `docs/REVISAO-BETA.md` | revisão de estabilidade (auth, erros, estados de UI) + checklist com falhas simuladas |
| `docs/CHANGES.diff` | diffs da revisão de estabilidade |
| `docs/REDESIGN.md` | auditoria e entrega do redesign visual |
| `docs/THREAT-MODEL.md` | ativos, atacantes, superfícies, fronteiras de confiança |
| `docs/SECURITY-AUDIT.md` | 20 achados com severidade, exploração, correção, risco residual + testes de abuso (auditoria de 2026-09, da versão sem Studio) |
| `docs/AUDITORIA-SEGURANCA-2026-12.md` | revisão da 1.6.0 (Studio, pagamentos, WhatsApp, equipes): achados, correções da 1.6.1, o que configurar e riscos que ficaram |
| `docs/SECURITY-CHECKLIST.md` | configuração manual Supabase/Vercel/OpenRouter/GitHub, requisitos futuros (uploads, web, tools, Stripe), checklist de lançamento |
| `SECURITY.md` | política de divulgação responsável (preencher o e-mail) |
| `docs/briefings/01…06` | os pedidos originais do fundador, na ordem em que foram feitos |

---

## 12. Acessos

O Guilherme deve te dar acesso **com conta individual** (nunca senha compartilhada) a: GitHub (repositório privado), Supabase, Vercel e OpenRouter, com o menor papel que permita o trabalho. Chaves nunca por WhatsApp/e-mail/print: cada um gera a própria chave de desenvolvimento, ou as chaves ficam só nas Environment Variables da Vercel. MFA ligado em todas as contas.
