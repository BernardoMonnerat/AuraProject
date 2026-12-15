# Simulação local da Aura

Roda o app inteiro na máquina, sem nenhuma chave real e sem Docker. O app de produção (`next build` + `next start`) conversa com imitações locais de todos os serviços de fora:

- Supabase (Postgres, PostgREST, Auth e Storage);
- OpenRouter;
- Mercado Pago;
- fal.ai;
- WhatsApp (Meta);
- Resend.

Serve para testes de ponta a ponta: contas, chat, pagamentos, Studio e login pelo navegador.

Precisa de:

- Node 22;
- um PostgreSQL 15+ instalado (o padrão é o do Laragon; outro, aponte com `AURA_SIM_PG_BIN`);
- internet só na primeira vez, para baixar o PostgREST;
- Chrome instalado, para o login pelo navegador e para gerar o vídeo de teste.

Nenhuma dependência npm nova: tudo é Node puro (`.mjs`).

## Peças e portas

| Peça | Porta | O que é |
|---|---|---|
| Postgres | 55433 | Cluster próprio em `simulacao/.dados/pg`, sem senha (trust), só em 127.0.0.1. Banco `aura`, usuário `postgres` |
| PostgREST 12.2.12 | 54322 | O mesmo do Supabase, de verdade (binário em `simulacao/.bin/`). Entra como `authenticator` e troca para `anon`/`authenticated`/`service_role` pelo JWT |
| Supabase falso | 54321 | `/rest/v1` (repassa ao PostgREST), `/auth/v1` (imita o GoTrue), `/storage/v1` (arquivos em `.dados/storage`), CORS, caixa de e-mail falsa |
| Serviços falsos | 54400 | OpenRouter, Mercado Pago, fal, WhatsApp e Resend, mais os endereços de controle `/_controle/...` |
| App | 3200 | `next start -p 3200`, em `http://localhost:3200` |

As portas 5432 e 55432 não são usadas.

### O banco

O banco é o `supabase/schema.sql` do projeto, aplicado sobre um esqueleto do Supabase, `simulacao/supabase-esqueleto.sql`. O esqueleto cria:

- os papéis `anon`, `authenticated`, `service_role` e `authenticator`;
- `auth.users` com as colunas do GoTrue, mais identities, sessions, refresh_tokens e one_time_tokens;
- `auth.uid()`, `auth.role()`, `auth.jwt()` e `auth.email()`, que leem `request.jwt.claims` como o Supabase;
- `storage.buckets`, `storage.objects` e `storage.foldername()`.

Por isso as políticas RLS, os gatilhos (`handle_new_user`) e as funções (`saldo_studio`, `abrir_ledger`...) rodam como na nuvem.

### Sem instalar o Postgres (PGlite)

Com o pacote `@electric-sql/pglite` em qualquer pasta, o banco e o REST rodam dentro do Node, sem baixar nada:

```bash
AURA_SIM_PGLITE=/caminho/node_modules/@electric-sql/pglite node simulacao/subir.mjs
```

É um Postgres de verdade, mas com **uma conexão só**: disputas simultâneas de trava não acontecem nele. Para isso, use o modo com Postgres.

## Comandos

Na raiz do projeto:

```bash
node simulacao/subir.mjs --zerar     # sobe tudo do zero (banco recriado, arquivos apagados) e fica rodando
node simulacao/subir.mjs             # sobe mantendo os dados (cria o banco só se faltar)
node simulacao/app.mjs build         # next build com as variáveis da simulação (outro terminal)
node simulacao/app.mjs start         # next start -p 3200 (o PID fica em simulacao/.dados/app.pid)
node simulacao/prova-de-vida.mjs     # confere (a)..(e) de ponta a ponta; ou só alguns: ... a c
node simulacao/testes/rodar.mjs      # a bateria inteira (8 áreas); ou só algumas: ... chat pagamentos
node simulacao/testes/chat.mjs paralelos   # uma área, só os cenários cujo título contém o texto
node simulacao/descer.mjs            # para tudo que a simulação subiu (app incluído), pelos PIDs guardados
node simulacao/banco.mjs recriar     # só recria o banco (com o Postgres da simulação no ar)
node simulacao/banco.mjs psql "select count(*) from profiles"
node simulacao/gerar-video.mjs       # refaz simulacao/recursos/video-5s.mp4 (já vem pronto)
```

O `subir.mjs` faz o seguinte:

1. Se recusa a subir se outra simulação estiver rodando ou se as portas 54321, 54322 ou 54400 estiverem ocupadas.
2. Escreve `simulacao/.env.simulacao` com todas as variáveis.
3. Mostra o que subiu e fica rodando. A saída de cada peça aparece com prefixo e vai também para `simulacao/.dados/logs/<peça>.log`.

Ctrl+C no `subir.mjs` (ou `descer.mjs`) para só os processos que ela mesma iniciou, pelos PIDs de `simulacao/.dados/pids.json`.

### Rodar o app sem o `app.mjs`

O `app.mjs` só carrega o `.env.simulacao` e chama o Next. À mão:

PowerShell:

```powershell
Get-Content simulacao\.env.simulacao | Where-Object { $_ -match '^[A-Z0-9_]+=' } | ForEach-Object { $k, $v = $_ -split '=', 2; Set-Item "env:$k" $v }
npx next build
npx next start -p 3200
```

Git Bash:

```bash
set -a; source simulacao/.env.simulacao; set +a
npx next build
npx next start -p 3200
```

Cuidados:

- **O `next build` guarda no `.next` os endereços `NEXT_PUBLIC_*`.** Isso inclui o Supabase falso, e também a CSP, que libera esse endereço. Para voltar a usar o Supabase de verdade, faça um build novo sem essas variáveis.
- Um `.env`/`.env.local` na raiz também é lido pelo Next. As variáveis da simulação têm prioridade, mas as que faltarem vêm de lá; o `app.mjs` avisa quando o arquivo existe.

## Variáveis (`simulacao/.env.simulacao`)

Todas são escritas pelo `subir.mjs`, com valores de mentira fixos (`comum.mjs` → `SEGREDOS`):

- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`, mais `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`. As chaves são JWTs assinados com o segredo da simulação, o mesmo do PostgREST.
- **Site:** `NEXT_PUBLIC_SITE_URL=http://localhost:3200`, `NEXT_PUBLIC_CONTATO_EMAIL`.
- **Serviços:** `OPENROUTER_API_KEY`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `FAL_KEY`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `NEXT_PUBLIC_WHATSAPP_NUMERO`, `RESEND_API_KEY`, `RESEND_FROM`.
- **Outras:**
  - `CRON_SECRET`;
  - `STUDIO_ADMINS=admin@simulacao.local`;
  - `DOLAR_REAIS`, e `AURA_DOLAR=5.74`, para não buscar a cotação na internet;
  - `AURA_TETO_*` e `AURA_SAL_VISITANTE`;
  - `AURA_CONFIAR_PROXY=1`, para o app aceitar o `x-forwarded-for` dos testes: um IP por teste, cada um com os próprios limites.
- **Ganchos:** `AURA_SIMULACAO=1` e os endereços:
  - `AURA_SIM_OPENROUTER_URL=http://127.0.0.1:54400/openrouter/api/v1`
  - `AURA_SIM_MERCADOPAGO_URL=http://127.0.0.1:54400/mercadopago`
  - `AURA_SIM_FAL_QUEUE_URL=http://127.0.0.1:54400/fal/queue`
  - `AURA_SIM_FAL_RUN_URL=http://127.0.0.1:54400/fal/run`
  - `AURA_SIM_WHATSAPP_URL=http://127.0.0.1:54400/whatsapp/v21.0`
  - `AURA_SIM_RESEND_URL=http://127.0.0.1:54400/resend`

Variáveis opcionais dos scripts:

- `AURA_SIM_PG_BIN`: pasta `bin` do PostgreSQL.
- `AURA_SIM_PLAYWRIGHT`: pasta do `playwright-core`, usado pela prova de vida (e) e pelo `gerar-video.mjs`.

## Ganchos no app (`lib/simulacao.ts`)

Só valem com `AURA_SIMULACAO=1` **e** fora da Vercel (sem a variável `VERCEL`, nem em prévia). Fora disso o app faz exatamente o que fazia antes: os endereços são os reais e as regras de https continuam iguais.

| Onde | O que muda na simulação |
|---|---|
| `lib/openrouter.ts` | API em `AURA_SIM_OPENROUTER_URL` |
| `lib/mercadopago.ts` | API em `AURA_SIM_MERCADOPAGO_URL` |
| `lib/fal.ts` | Fila e chamada direta em `AURA_SIM_FAL_QUEUE_URL`/`AURA_SIM_FAL_RUN_URL`. Os links de status e de resultado só são aceitos se forem do próprio fal falso; na vida real continuam presos a https + `queue.fal.run` |
| `lib/whatsapp.ts` | Graph API em `AURA_SIM_WHATSAPP_URL` |
| `lib/studio-aviso.ts` | Resend em `AURA_SIM_RESEND_URL` |
| `lib/studio-servidor.ts` | Aceita site em http para o aviso do fal (`?fal_webhook=`) e para a tela final das contas grátis. Na vida real, exige https |
| `app/auth/callback/route.ts` | Usa a origem real do pedido no redirecionamento, como já fazia no `next dev`. Só fora da Vercel (`simulacaoLocal()`) |

## Ajudantes de teste (`simulacao/cliente.mjs`)

```js
import * as sim from "./simulacao/cliente.mjs";
const u = await sim.criarUsuario({ nome: "Ana" });                 // { id, email, senha, sessao, cookies, cookie }
const r = await sim.pedirApp("/api/chat", { usuario: u, ip: sim.novoIp(), json: { prompt: "oi" } });
const eventos = await sim.lerNdjson(r);
await sim.aprovarPagamento(idDoPagamento);                         // MP falso aprova e manda o aviso assinado ao app
const linhas = await sim.sql("select plan from subscriptions where user_id = $1", [u.id]);
const email = await sim.ultimoEmail("ana@...");                    // link mágico da caixa falsa
sim.fecharBanco();
```

- **`criarUsuario`** cria a conta pela API admin, já confirmada, o que dispara `handle_new_user`. Depois entra com senha e monta os cookies no formato exato do `@supabase/ssr`:
  - nome `sb-127-auth-token`;
  - valor `base64-` + base64url do JSON da sessão;
  - em pedaços `.0`/`.1` acima de 3180 caracteres.
- **`pedirApp`** manda o cookie, o `Origin: http://localhost:3200` (em POST/PUT/DELETE) e o `x-forwarded-for`. Não segue redirecionamentos, para o teste ver o 307.
- **Também:**
  - `cookiesDaSessao`, `entrar`, `apagarUsuario`;
  - `controle(caminho, corpo)` e `controleSupabase(...)`;
  - `mudarPagamento`, `mudarAssinatura`, `repetirAviso`;
  - `modoOpenRouter`, `chamadasOpenRouter`;
  - `modoFal`, `terminarFal`, `falharFal`, `contagemFal`;
  - `receberWhatsapp`, `mensagensWhatsapp`, `emailsResend`;
  - `falhasMp(mapa)`: falhas forçadas na API do Mercado Pago (ver abaixo);
  - `rest(caminho, { jwt, metodo, json, cabecalhos })`: pedido direto ao PostgREST (`/rest/v1`) com a chave anon e o JWT da conta (ou anon), como o navegador faria sem passar pelo app. Devolve `{ status, dados, texto }`;
  - `zerarServicos`, `esperarAte`.

## Como cada imitação se comporta

### Supabase falso (54321)

**Auth** (`/auth/v1`):

- **Rotas:** `health`, `settings`, `signup`, `otp`, `verify` (GET e POST), `token` (`password`, `refresh_token`, `pkce`), `user` (GET/PUT), `logout` (escopos), `admin/users` (criar, listar, ler, mudar, apagar) e `admin/generate_link`.
- **Erros** no formato do GoTrue: `{code, error_code, msg}`.
- **Sessão:** JWT HS256 com o mesmo segredo do PostgREST, com `sub`, `role`, `email`, `session_id` e `aal`. O refresh token é de uso único, com 10 s de tolerância.
- **Link mágico:**
  - Leva ao `emailRedirectTo` (se estiver na lista permitida), como o modelo do Supabase com `{{ .RedirectTo }}?token_hash=...&type=email`.
  - Com PKCE, o `token_hash` vem com prefixo `pkce_`.
  - O link é de uso único, vence em `validadeOtp` segundos (3600) e só pode ser pedido de novo depois de 60 s.

**Storage** (`/storage/v1`):

- **Operações:** upload (multipart ou corpo cru), download, `HEAD`, links assinados (um ou vários), upload assinado (`PUT ...?token=`), `list` (pastas sem `id`, `search`), remove e `bucket`.
- **Regras do bucket:** `allowed_mime_types` (erro 415) e `file_size_limit` (erro 413). Arquivo repetido dá 409, a não ser com `x-upsert`.
- **Acesso:** só a chave de serviço ou um token assinado. Com outras chaves, o upload dá 403 e a leitura dá 404, como faria a RLS sem políticas.
- **Download:** aceita `Range` (responde 206), usado pelo app para medir a duração dos vídeos.

**Controle:**

| Endereço | Para quê |
|---|---|
| `GET /_controle/saude` | está no ar |
| `GET /_controle/emails?para=` | e-mails enviados (link mágico), mais novo primeiro |
| `GET /_controle/emails/ultimo?para=` | o último |
| `DELETE /_controle/emails` | esvazia a caixa |
| `GET/POST /_controle/auth/config` | `{validadeJwt, validadeOtp, intervaloOtp, siteUrl, retornosPermitidos}`: ex. `validadeJwt: 5` para testar sessão vencendo |
| `GET /_controle/chaves` | chaves anon e de serviço |

### OpenRouter falso (`/openrouter/api/v1`)

- **Rotas:** `chat/completions` (com e sem stream) e `models` (os do `lib/models.catalog.json`).
- **Chave:** exige `Bearer` igual à chave da simulação.
- **Modelos:** um modelo fora do catálogo, ou marcado como indisponível, recebe 400 "is not a valid model ID".
- **Tipo de cada chamada:** é reconhecido pelo prompt de sistema, que diz se é moderação, intérprete, diretor, roteiro, revisores, divergência (`/api/divergencia`, devolve o JSON `{nivel, resumo, pontos, conferir}` com as IAs da pergunta) ou chat. Cada tipo recebe uma resposta no formato que o app espera. O texto do chat começa com "Resposta simulada".
- **Custo:** `usage` com `cost` calculado sobre os tokens (prompt = caracteres/4).
- **Stream:**
  - comentário `: OPENROUTER PROCESSING`, pedaços do texto, fim e um pedaço só com `usage`, e por último `[DONE]`;
  - com o plugin web, inclui `url_citation`.

`POST /_controle/openrouter/modo` aceita:

- **`modo`**, que vale só para chamadas de chat:
  - `normal`;
  - `lento`, com `atrasoMs` entre pedaços;
  - `erro5xx`;
  - `erro_no_meio`, que corta o stream depois de alguns pedaços.
- **`vezes`**: quantas chamadas usam o modo antes de voltar ao normal. Sem esse campo, vale até mudar.
- **`moderacao`**: `aprovar` | `reprovar` | `invalida` | `erro` (a moderação responde 502).
- **`interprete`**: `normal` | `perguntas`. Com `perguntas`, o intérprete devolve perguntas ao usuário.
- **`revisor`**: `aprovar` | `reprovar`.
- **`pedacos`** e **`modelosIndisponiveis`**.

`GET /_controle/openrouter/chamadas` lista cada chamada com tipo, modelo, tamanho do prompt, status e onde parou. `DELETE` limpa a lista.

### Mercado Pago falso (`/mercadopago`)

- **Pagamentos** (`/v1/payments`):
  - `POST` só aceita Pix (`payment_method_id: "pix"`), respeita `X-Idempotency-Key` e devolve o QR em `point_of_interaction`;
  - `GET /v1/payments/:id` lê um pagamento.
- **Outras rotas:**
  - `/checkout/preferences`;
  - `/preapproval` (`POST`/`GET`/`PUT`): o `PUT` muda o status e avisa o app;
  - `/authorized_payments/:id`.
- **Páginas de pagar:** `init_point` aponta para páginas HTML simples:
  - `/mercadopago/checkout/:id`;
  - `/mercadopago/assinatura/:id`.
- **Avisos ao app:** vão para o `notification_url` do pedido (ou `http://localhost:3200/api/pagamentos/aviso`) com:
  - `?data.id=&type=`;
  - `x-request-id`;
  - `x-signature: ts=..,v1=..`, um HMAC-SHA256 de `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` com `MERCADOPAGO_WEBHOOK_SECRET`, como o Mercado Pago.

| Controle (`POST`, corpo opcional) | Efeito |
|---|---|
| `/_controle/mp/pagamentos/:id/aprovar` | aprova e avisa (`{avisar:false}` não avisa) |
| `.../recusar`, `.../estornar`, `.../chargeback`, `.../cancelar`, `.../mediacao` | muda o status e avisa |
| `/_controle/mp/assinaturas/:id/autorizar` | autoriza e faz a 1ª cobrança (`{cobrar:false}` não cobra) |
| `.../pausar`, `.../cancelar` | muda e avisa (`subscription_preapproval`) |
| `.../cobrar` | nova cobrança (`subscription_authorized_payment` + o pagamento). Opções: `{status, semReferencia, avisarPagamento, transaction_amount}` |
| `/_controle/mp/preferencias/:id/pagar` | paga uma preferência (cria o pagamento aprovado) |
| `/_controle/mp/avisos/:n/repetir` | manda de novo o aviso nº n, igual (replay) |
| `/_controle/mp/aviso` | aviso avulso `{tipo, dataId, assinatura: "certa"\|"errada"\|"sem"}` |
| `GET /_controle/mp/{pagamentos,assinaturas,preferencias,cobrancas,avisos,chamadas}` | o que existe, cada aviso (com a resposta do app) e cada chamada |
| `/_controle/mp/falhas` | falhas forçadas na API: `{"PUT /preapproval": 500, "GET /v1/payments": 503}` (método + começo da rota → status). `{}` desliga; `GET` lista. O `/zerar` também desliga |

- **Ids:** os pagamentos e as cobranças ganham ids que crescem com o relógio (não recomeçam do mesmo número a cada vez que os serviços sobem). O banco guarda `pagamentos_mp` entre execuções sem `--zerar`, e um id repetido seria tratado pelo app como aviso já processado.
- **Data da próxima cobrança:** a cobrança feita na autorização é a do período que a autorização marcou (não empurra `next_payment_date`); cada `.../cobrar` seguinte empurra um ciclo.

### fal falso (`/fal/queue`, `/fal/run`)

- **Fila:** devolve `request_id`, `status_url` e `response_url` no formato do fal (base = os dois primeiros pedaços do endpoint).
- **Status:** `IN_QUEUE` (202) ou `COMPLETED` (200).
- **Resultado:** no formato de cada ferramenta (`video`, `images`, `audio`, `timestamps`...).
- **Arquivos de saída:** todos são o mesmo MP4 real de 5 s (`recursos/video-5s.mp4`, 180x320, H.264), servido com `Range`.
- **Aviso:** se o envio traz `fal_webhook`, o fal falso avisa o app ao terminar.

| Controle | Efeito |
|---|---|
| `POST /_controle/fal/modo {modo, segundos}` | `normal` (pronto em 2 s), `lento` (≥ 60 s), `falhar`, `manual` (só termina pelo controle) |
| `POST /_controle/fal/terminar {request_id?}` / `.../falhar` | termina ou falha um pedido (ou todos os pendentes) |
| `GET /_controle/fal/envios`, `.../contagem`, `.../avisos` | cada envio; quantos por endpoint (para conferir duplicatas); avisos ao app |

### WhatsApp falso (`/whatsapp/v21.0`)

- `POST /:phoneId/messages` confere o token e o número e guarda a mensagem.
- **Controle:**
  - `GET`/`DELETE /_controle/whatsapp/mensagens`: o que o app mandou.
  - `POST /_controle/whatsapp/receber {de, texto, nome, assinatura: "certa"|"errada"|"sem"}`: entrega ao `/api/whatsapp` uma mensagem recebida, com `X-Hub-Signature-256`.
  - `GET /_controle/whatsapp/recebidas`: o que foi entregue.
  - `POST /_controle/whatsapp/verificar {token?, desafio?}`: faz o desafio de verificação do webhook no app (`hub.challenge`).

### Resend falso (`/resend`)

`POST /emails` guarda o e-mail. `GET /_controle/resend/emails` lista.

### Geral

`POST /_controle/zerar` (porta 54400) esquece pagamentos, filas, mensagens, chamadas e modos.

## Bateria de testes (`simulacao/testes/`)

Um arquivo por área, cada um roda sozinho (`node simulacao/testes/<area>.mjs [trecho do título]`). O `rodar.mjs` confere se o app (3200), o Supabase falso e os serviços falsos estão no ar, roda as áreas uma depois da outra e mostra o resumo `OK`/`FALHOU` de cada cenário. Sai com código 1 se algum cenário falhar. O resultado de cada área fica em `simulacao/.dados/testes/<area>.json`.

Regras de todos os cenários (em `testes/base.mjs`):

- cada cenário cria as próprias contas (e-mail único) e usa o próprio IP (`x-forwarded-for` de `novoIp()`), então os limites por IP e por conta não se misturam;
- antes de cada cenário, os serviços falsos voltam ao normal (OpenRouter normal, fal normal em 2 s, sem falhas do MP);
- o efeito é conferido no banco, no armazenamento ou no serviço falso, não só no status HTTP;
- os totais do servidor (`__total__`, `__gratis__`) que um cenário mexe voltam ao valor de antes;
- as fotos do navegador (só das telas com problema) vão para `AURA_SIM_FOTOS` (padrão `simulacao/.dados/fotos`).

| Área | O que cobre |
|---|---|
| `conta` | link mágico no navegador e reuso recusado; link de outra pessoa com alguém logado (aviso, "Não fui eu", trocar de conta); confirmar vindo de outro site (Node e Chrome de verdade); sair limpa o `localStorage`; exportar sem colunas internas nem dados de outra conta; excluir conta (assinaturas do MP canceladas, arquivos apagados, sessão morta); excluir com o MP fora do ar não apaga nada; excluir de outro site → 403 |
| `chat` | visitante (cota no banco, devolução quando falha, IA top, teto do servidor); perguntas simultâneas na última da cota (visitante e conta); conta grátis até o limite do dia, do mês e do teto `__gratis__`; no máximo `maxConcurrent` respostas juntas; parar no meio e conexão caindo → `parado` com custo; erro antes do texto não conta; perguntas da Equipe de IAs contam; divergência respeita o plano; IAs top recusadas no grátis; `/api/arquivo` (texto, planilha, bomba de zip, zip que mente o tamanho, 5.100 entradas, 11 MB com e sem Content-Length, `.exe`); imagem em Markdown não carrega; corpo de 600 KB chunked → 413 |
| `pagamentos` | Pix do Pro mensal/anual, Business com lugares (e valor errado), combinado, pacote avulso e plano do Studio (mensal, anual e a recarga do mês pela rotina); mesmo plano soma; outro plano → 409 (pt/en) e aviso tardio não troca; replay ao mesmo tempo; assinatura do aviso; pagamento 404 → 500; estorno/chargeback (plano, créditos, combinado, pacote extra, bônus de indicação); cartão (autorizar, renovar sem somar, recusada, pausar, cancelar, chargeback, Studio); segunda assinatura no cartão; tolerância 3/10 dias; plano vencido no chat e no Studio; autoindicação |
| `studio` | clipe até pronto, igual com o aviso do fal 3 vezes ao mesmo tempo; vídeo completo com narração, música e legenda; moderação reprovando, fora do ar, inválida e palavra proibida (nada cobrado nem enviado); 402; fal falhando devolve; editor (envio assinado de uso único, tipos no app e no armazenamento, cota de 2 GB e de 500 arquivos, `guardar` só caminhos próprios, duração medida, acabamento > 3 min); apagar edição e vídeo; marcas; rotina com `CRON_SECRET`; painel só `STUDIO_ADMINS` |
| `equipe` | convidar, lugares, aceitar (e-mail certo, dois cliques), herdar o Business, 6 convites ao mesmo tempo, convite vencido e reconvite, remover, gestor vencido ou estornado |
| `whatsapp` | ligar com código (hífen, minúsculas), reuso, conversa no histórico e em `usage`, imagem, desligar; 5 erros bloqueiam só aquele número; assinatura errada/sem → 401; limite do dia, do mês e teto `__gratis__` |
| `rls` | todas as tabelas do `public` com o JWT de outra conta e anon; colunas internas de `studio_videos`; escrever plano, créditos, uso e dados de outra conta; anon na lista de espera; todas as funções `SECURITY DEFINER` (lidas do `pg_proc`) via `/rpc` |
| `afiliados` | entrar no programa, link, comissão na mesma transação, prazo, repasse, estorno antes e depois de pagar, autoindicação, equipe grande, chave Pix, painel só do dono |
| `paginas` | todas as páginas do sitemap, `/login` e um convite inexistente sem conta; todas as do app numa conta grátis e numa Pro; temas claro/escuro × pt/en; sem erro de JavaScript nem no console, sem `undefined`/`NaN` na tela, tema certo no `<html>` |

Para rodar do zero:

```bash
node simulacao/subir.mjs --zerar     # terminal 1
node simulacao/app.mjs build && node simulacao/app.mjs start   # terminal 2
node simulacao/testes/rodar.mjs      # terminal 3
node simulacao/descer.mjs
```

## Prova de vida (`prova-de-vida.mjs`)

| | O que confere |
|---|---|
| (a) | Conta criada pelo ajudante abre `/app/settings`: 200, sem redirecionar, com o e-mail na página. Sem sessão: 307 para `/login?next=` |
| (b) | `POST /api/chat` logado responde em NDJSON (`meta`, `delta`, `done`). Grava pergunta e resposta em `messages`, conta em `usage` (pedidos, tokens, custo) e fecha o `model_requests` |
| (c) | Checkout Pix do Pro, depois o MP falso aprova e o aviso assinado chega (200). Resultado: `subscriptions.plan = 'pro'` com vencimento ~30 dias. Também: replay não muda nada, assinatura errada dá 401 e o pagamento fica em `pagamentos_mp` |
| (d) | Clipe do Studio (Hailuo 6 s, que custa os 3 créditos de teste) numa conta grátis. Passa pelo vídeo, pela tela final ("cartão") e pela junção ("marca"), um envio ao fal por etapa, até `studio_videos.status = 'pronto'`. O MP4 fica no armazenamento (`storage.objects` + disco) e abre pelo link assinado. O e-mail "Seu vídeo ficou pronto" chega no Resend falso |
| (e) | Chrome headless: `/login`, depois e-mail, a caixa falsa, abrir o link, `/login/confirmar` e "Entrar". Resultado: `/app` logado, cookie `sb-127-auth-token`, `registros_acesso` gravado, e o link usado de novo dá `error=expired`. Sem contorno: o clique de verdade, com o `Origin: null` que o Chrome manda |

## Defeitos do app encontrados (corrigidos na 1.6.2)

A lista completa está no CHANGELOG (1.6.2) e na auditoria (`docs/AUDITORIA-SEGURANCA-2026-12.md`, achados 36 a 41). O primeiro, achado na prova de vida, fica explicado aqui.

**Erro de hidratação raro (#418) e tema perdido.** Em cerca de 0,5% das aberturas das páginas do app, o React desistia de hidratar o conteúdo da página e o `<html>` voltava ao tema escuro. Como foi achado:

- **Pilha de componentes:** o Next descarta a pilha em produção. Para obtê-la, o `onRecoverableError` foi alterado temporariamente no `.next/static/chunks`. A diferença estava no filho do `<main>` do `AppShell`.
- **HTML do servidor:** o conteúdo chega numa fronteira pendente (`<template id="B:0">`, depois `$RC`). No DOM final, as marcas da fronteira somem, sinal de que o trecho foi redesenhado.
- **O que não era:** a causa não é o `loading.tsx`, nem o uso do plano carregado pelo `ProvedorPlano`. O erro continua com os dois desligados.
- **Correção (1.6.2):** fronteira `<Suspense>` própria em volta de `{children}` no `AppShell`. Resultado: 0 erros em 624 aberturas, contra 8 em cerca de 1.500 antes.

Para medir de novo, rode a área `paginas` várias vezes. O script de contagem fica fora do repositório. Ele usa a conta grátis, abre 13 páginas × 4 combinações com 4 abas por vez e registra `pageerror` com `418`.

### Link mágico no Chrome

**O login por link mágico não terminava no Chrome.** A página `/login/confirmar` declara `referrer: "no-referrer"`, e com essa política o Chrome manda `Origin: null` no POST do formulário para `/auth/callback`. O `sameOriginStrict` (`lib/security.ts`) recusava o pedido (`login_confirm_cross_site` no log, `/login?error=invalid` na tela), em https também.

Agora `Origin` ausente ou `null` passa só com `Sec-Fetch-Site: same-origin`, que nenhuma página consegue forjar; formulário de outro site continua recusado. A prova de vida (e) clica de verdade, sem contorno.

Um cuidado da bateria: o Studio grava `pronto` antes de copiar o MP4 para o armazenamento (`concluir`, `lib/studio-servidor.ts`); por isso as esperas pelo clipe pronto também esperam o `arquivo_path`.

## Limitações

- **Auth:** não tem Google (OAuth), troca de e-mail nem envio de e-mail de verdade (os e-mails ficam na caixa falsa).
- **Storage:** não aplica as políticas RLS de `storage.objects`. Só a chave de serviço e os links assinados passam, que é o que o app usa.
- **Realtime e Edge Functions:** não existem; o app não usa.
- **Respostas da IA:** são textos fixos e determinísticos; não há tokenização real. O custo é uma conta simples sobre os caracteres.
- **Mercado Pago:** só Pix e assinatura no cartão (`preapproval`). Não tem cartão avulso, boleto, reembolso parcial nem a API de disputas.
- **fal:** todo resultado é o mesmo MP4 (ou ele mesmo como imagem/áudio); não tem os eventos de `logs`.
- **Rede local:** tudo em http. O app real exige https para avisos do fal, tela final e links de saída; a simulação libera isso só com os ganchos acima.
- **CSP e HSTS:** o build de produção manda `upgrade-insecure-requests` e `Strict-Transport-Security`. O Chrome respeita sem quebrar as páginas, mas sobe para https o redirecionamento do prefetch de `/login` de quem está logado (307 → `/app`), o que aparece no console como `ERR_SSL_PROTOCOL_ERROR` e "Failed to fetch RSC payload". No ar (https) não acontece; a área `paginas` ignora essas duas mensagens.
- **Limites na memória:** os limites por IP e por conta (`lib/ratelimit.ts`) ficam na memória do app e só zeram reiniciando o app. Rodar a mesma área muitas vezes seguidas não esbarra neles porque cada cenário usa contas e IPs novos; o limite de rajada do WhatsApp (6 mensagens por minuto por número) é o que mais aparece, por isso cada cenário usa números novos.
- **Processos:** o `descer.mjs` só conhece o app iniciado pelo `app.mjs`. Um `next start` aberto à mão, pare você mesmo.
