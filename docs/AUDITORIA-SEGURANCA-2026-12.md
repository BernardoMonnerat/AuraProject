# Auditoria de segurança — dezembro de 2026 (versão 1.6.0 → 1.6.1)

Revisão feita em 2026-12-12 sobre a branch `site-profissional` (v1.6.0: site, chat, Studio, editor, pagamentos pelo Mercado Pago, WhatsApp, equipes). As correções estão na 1.6.1. A auditoria anterior (`docs/SECURITY-AUDIT.md`, 2026-09) é de antes do Studio, dos pagamentos e do WhatsApp.

## Como foi feita

- Leitura de todo o código do servidor, dividida em quatro frentes (autenticação e chat; pagamentos e integrações; Studio; banco, frontend e configuração), e depois uma revisão independente das próprias correções.
- `npm ci`, `tsc --noEmit`, `next build` e `npm audit`.
- O `schema.sql` e todas as migrações aplicados num Postgres 17 com um esqueleto do Supabase (papéis `anon`/`authenticated`/`service_role`, `auth.uid()`, `storage`, privilégios padrão do Supabase). As políticas foram testadas como usuário simulado. As migrações novas também foram aplicadas sobre um banco já com dados, duas vezes cada (idempotência).
- App em produção (`next start`), com 36 páginas abertas no Chrome sem erro de JavaScript e cerca de 35 rotas de API exercitadas com e sem sessão, com origem de outro site, corpo inválido ou grande demais, aviso sem assinatura e cron sem segredo.
- **Não testado ponta a ponta** (sem credenciais na máquina): login real no Supabase, respostas da OpenRouter, pagamentos no Mercado Pago, geração no fal.ai e WhatsApp da Meta. Teste esses fluxos num ambiente de homologação antes de abrir para clientes.

## Achados e correções

Severidade: **A** alta, **M** média, **B** baixa. Todos corrigidos na 1.6.1, salvo o que está em "Riscos que ficaram".

| # | Sev. | Onde | Problema | Correção |
|---|---|---|---|---|
| 1 | A | `lib/plano-conta.ts` | Plano lido só pelo nome: um Pix de um mês dava Pro/Business para sempre (e a equipe herdava) | `assinaturaVale()` em `lib/plans.ts`: status ativo + vencimento, tolerância de 3 dias (10 no cartão) |
| 2 | A | `app/api/studio/editor/route.ts` | Edição guardada podia apontar para arquivo de outra conta; o servidor assinava o link (IDOR) | Só caminhos `<própria conta>/…`, sem `..`; caminhos alheios descartados ao salvar |
| 3 | A | `editor/guardar` + ações pagas do Studio | Duração do vídeo exportado vinha do navegador e definia o preço e o limite de 60 s | Duração medida no arquivo (mediabunny); medida de novo nas ações pagas |
| 4 | A | `editor/guardar`, `studio/route.ts` | Título do export ia à IA de vídeo sem moderação ("versão", "continuar") | Moderação no título e sempre no texto que vai à IA |
| 5 | A | `app/api/chat/route.ts` | Parar a resposta no meio deixava o pedido sem contar na cota | Status `parado`, contado pelo `bump_usage`, com custo estimado |
| 6 | A | `app/api/chat/route.ts` | Perguntas do intérprete (Equipe de IAs) não contavam | Registro com o custo do intérprete |
| 7 | M | `app/api/pagamentos/aviso` | Estorno e chargeback não revogavam nada | Desfaz créditos, bônus, plano, combo, Studio e pacote; cancela a assinatura no chargeback |
| 8 | M | `lib/studio-servidor.ts`, `GET /api/studio/[id]` | Corrida: consultas paralelas mandavam vários vídeos pagos ao fal com uma cobrança | Troca de etapa atômica (`tomarVez`); limite por minuto no andamento |
| 9 | M | `components/ui/Markdown.tsx`, CSP | Imagem em markdown + `img-src *.supabase.co` permitiam vazar a conversa (prompt injection) | Imagens não carregam; CSP só com o host do próprio projeto |
| 10 | M | banco: `waitlist` | Chave pública gravava direto na lista (sem limite) e revelava quem já estava nela | Só o servidor grava |
| 11 | M | `/api/divergencia` | Não respeitava o plano de quem tinha conta | Mesmas checagens do chat |
| 12 | M | `lib/arquivos.ts` | .xlsx/.docx "bomba" podiam derrubar a instância | Limite descompactado (20 MB por entrada, 50 MB no total, 5 mil entradas), conferido também nos bytes reais |
| 13 | M | `lib/studio-moderacao.ts` | Moderação liberava o pedido quando falhava | Falha bloqueia (503 "tente de novo"); só passa com aprovação explícita |
| 14 | M | `app/api/account/delete` | Excluir a conta não cancelava a assinatura no cartão | Cancela todas antes; se falhar, não apaga |
| 15 | M | `app/auth/callback` | Link mágico entrava direto: o atacante mandava o próprio link e a vítima usava a conta dele | Tela de confirmação com POST de mesma origem; aviso de troca de conta |
| 16 | M | `lib/ratelimit.ts`, demo, visitante | Limites em memória zeravam ao encher (`clear()`); IPv6 infinito; teto do demo só em memória | Descarte só do mais antigo; IPv6 por /64; teto do demo no banco |
| 17 | M | `aviso` (revisão das correções) | Pagar antes do vencimento recomeçava a contagem; o combo encurtava um Pro anual | Mesmo plano soma ao vencimento atual; troca de plano com outro valendo é recusada no checkout (409) e, se chegar assim mesmo, o plano atual fica (`plano_mantido` no log) |
| 18 | M | `account/delete` (revisão) | Arquivos do Studio ficavam no armazenamento (fotos, editor, exportados) | Remoção recursiva de tudo da conta |
| 19 | M | cota do editor (revisão) | Exportados contavam na cota sem forma de apagar | `DELETE /api/studio/[id]` + botão "Apagar" na galeria |
| 20 | B | banco: `messages` | Update só conferia `user_id`: dava para mover mensagem para a conversa de outra pessoa | Sem update pelo navegador; feedback amarrado à própria mensagem |
| 21 | B | banco: `studio_videos` | A conta lia custo interno, prompt final e endereços da fila do fal | Permissão só nas colunas que a interface usa |
| 22 | B | `aviso` | Aviso repetido recalculava vencimento; vencimento contava de "agora" | Tabela `pagamentos_mp` (idempotência); vencimento pela data de aprovação |
| 23 | B | `aviso` | Assinatura pendente ou alheia rebaixava a conta | Só rebaixa a assinatura registrada na conta; pendente é ignorada |
| 24 | B | `aviso` | Falha de processamento respondia 200 (MP não repetia) | 500 em falha; 404 de pagamento também é repetido |
| 25 | B | `whatsapp` | Código de 6 dígitos, tentativas só em memória; histórico lido sem filtrar dono | 8 caracteres, tentativas no banco por número; histórico filtrado pela conta |
| 26 | B | `studio`/`aviso` | Indicação de si mesmo com outra conta | Bloqueio por e-mail normalizado e pagador do MP |
| 27 | B | `studio/rotina` | Vencimento de créditos fora da trava do gasto | Função `vencer_creditos_studio` com a mesma trava |
| 28 | B | `editor/envio`, bucket | Tipo e tamanho só declarados; sem cota | Tipos e 100 MB no bucket; cota de 2 GB / 500 arquivos |
| 29 | B | `lib/visitante.ts` | Sal fixo "aura" sem a variável: hash do IP reversível | HMAC com sal secreto (derivado da service role se faltar) |
| 30 | B | `app/api/equipe` | Convites sem validade; lugares checados sem trava | 7 dias; `convidar_membro` atômico; nulo = vencido |
| 31 | B | `lib/security.ts` | Tamanho do corpo só pelo Content-Length | `lerJson`/`jsonComLimite` em todas as rotas |
| 32 | B | `lib/security.ts` | IP lido de cabeçalhos forjáveis fora da Vercel | Só cabeçalhos da Vercel; fora dela, `AURA_CONFIAR_PROXY=1` |
| 33 | B | `chat` (revisão) | Se a plataforma congelasse a função após fechar a aba, o registro ficava `pending` (não contava) | Finalização registrada com `after()` |
| 34 | B | `components/editor` | Rascunho do editor ficava no navegador após sair | Limpo ao sair e ao apagar a conta |
| 35 | B | `/api/studio/cartao` | Sem `FAL_KEY`, chave fixa permitia ver dados de qualquer marca | Sem chave, não responde |

Outros defeitos achados na mesma revisão: `supabase/schema.sql` não tinha as migrações de dezembro nem 4 limites de setembro (agora tem, e um banco novo sai idêntico a schema + migrações); `postcss` vulnerável dentro do Next (forçado para 8.5.35); barra lateral ilegível no tema claro; aviso do painel do Studio sem tradução.

## Verificado e correto (sem mudança)

RLS ligado em todas as tabelas; funções `SECURITY DEFINER` com `search_path` fixo e sem execução para `anon`/`authenticated`; créditos e plano sem escrita pelo navegador; assinatura do aviso do Mercado Pago (HMAC em tempo constante, falha fechada sem segredo) e releitura do pagamento na API; aviso do WhatsApp com `X-Hub-Signature-256`; cron com `CRON_SECRET`; sem open redirect no login; segredos fora de `NEXT_PUBLIC_`; histórico do git sem chaves; markdown sem HTML cru; sem SSRF (nenhuma URL do usuário é buscada pelo servidor).

## Testes de ponta a ponta na simulação local (1.6.2)

Depois da 1.6.1, o app rodou de ponta a ponta numa simulação local (`simulacao/`, PostgREST de verdade sobre o schema, imitações dos serviços externos), com 59 cenários que cobrem os 35 achados acima, mais todas as páginas no Chrome. Ela achou mais seis defeitos, corrigidos na 1.6.2 (detalhes no CHANGELOG):

| # | Grav. | Onde | Problema | Correção |
|---|---|---|---|---|
| 36 | A | `lib/security.ts` (`sameOriginStrict`) | Login por link mágico não terminava no Chrome (`Origin: null` com `referrer: no-referrer`) | `Origin` ausente ou `null` aceito só com `Sec-Fetch-Site: same-origin` |
| 37 | M | `app/api/chat/limites.ts` | Rajada passava do limite de pedidos do dia (o `usage` só conta pedido fechado) | Conta os pedidos ainda rodando, na ordem em que foram abertos |
| 38 | M | `app/api/chat/visitante.ts`, `lib/visitante.ts` | Rajada do visitante passava da cota | Cota gasta de forma atômica (`consumir_uso_visitante`) |
| 39 | M | `app/api/checkout/route.ts`, `aviso` | Segunda assinatura no cartão do mesmo plano: cobrança em dobro | 409 no checkout com cartão ativo (`assinaturas_mp`); o aviso cancela a antiga se duas forem autorizadas |
| 40 | B | `app/api/whatsapp/route.ts` | WhatsApp ignorava o teto do plano grátis do servidor | Mesma regra do chat (confere e soma o gasto) |
| 41 | B | `app/api/equipe/route.ts` | Gestor com Business vencido convidava | Convite pede o Business valendo |

Também na 1.6.2: `/api/arquivo` fora do middleware (corpo cortado em 10 MB) e uma fronteira `<Suspense>` no `AppShell` contra um erro raro de hidratação do React que trocava o tema claro pelo escuro.

## Ordem para subir

1. No Supabase, rodar as migrações `2026-12-15` → `2026-12-16` → `2026-12-17` → `2026-12-18` (banco que já existe). Projeto novo: só `schema.sql`.
2. Conferir no painel do Supabase que o bucket `studio` ficou com os tipos permitidos e o limite de 100 MB.
3. Mercado Pago → Webhooks: eventos "Pagamentos" e "Planos e assinaturas".
4. Vercel: `SUPABASE_SERVICE_ROLE_KEY`, `AURA_SAL_VISITANTE` (texto aleatório longo) e `NEXT_PUBLIC_SUPABASE_URL` disponíveis também no build.
5. Subir o código. Sem as migrações, o aviso do Mercado Pago responde 500 (o MP repete, nada se perde) e convidar para a equipe responde 503.

## Riscos que ficaram

- **Os serviços reais não foram testados de ponta a ponta.** Os fluxos do nosso código passam na simulação local (Pix, cartão, estorno, chargeback, fal, WhatsApp, link mágico, armazenamento), mas a imitação segue o formato documentado, não o serviço de verdade. Repetir os fluxos principais em homologação com as chaves de teste: pagamento e assinatura no Mercado Pago, geração no fal, WhatsApp da Meta, e-mail de login do Supabase, medição de duração com vídeo real na Vercel.
- Pagamentos aprovados **antes** da 1.6.1 não têm `ultimo_pagamento_id`: um estorno deles devolve créditos e pacote, mas não derruba o plano.
- Estorno de um pagamento antigo depois de uma renovação debita os créditos daquele pagamento, mas mantém o plano (o plano segue o último pagamento).
- No Studio anual, o estorno debita só os créditos daquele pagamento, não as recargas mensais já entregues.
- **Não há troca de plano com cálculo proporcional.** Com um plano valendo, o checkout recusa outro plano e pede para falar com a equipe. Upgrade de Pro para Business no meio do período fica manual até isso existir.
- O custo de uma resposta interrompida é **estimado** por faixa de preço do modelo (o catálogo não tem preço por token). Pôr o preço por token em `lib/models.catalog.json` deixaria a conta exata.
- Fotos e quadros enviados ao fal não passam por moderação de imagem (só o filtro do próprio fal).
- A CSP mantém `script-src 'unsafe-inline'` (hidratação do Next sem nonce).
- Ao trocar o sal, cada visitante ganha a cota do dia de novo uma única vez.
- Fora da Vercel sem `AURA_CONFIAR_PROXY=1`, os registros de acesso do Marco Civil gravam `sem-proxy` no lugar do IP.
