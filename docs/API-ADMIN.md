# API administrativa da Aura (contrato v1)

Para o servidor da admin da Koda ler os números da Aura (lucro, uso, clientes, Studio) e fazer três ações de cobrança (estender vencimento, ajustar créditos, cancelar cartão). Vale só para uso de servidor para servidor: a chave nunca vai para o navegador.

Base: `/api/admin/v1`. O código está em `app/api/admin/v1/` e `lib/admin-api/` (guarda, leituras, ações); o banco, em `supabase/migrations/2026-12-23_admin_api.sql`.

## Variáveis

Na Aura (Vercel):

| Variável | Para quê |
|---|---|
| `AURA_ADMIN_CHAVES` | Obrigatória. `id:sha256`, separadas por vírgula, até 3 (para a rotação). Só o hash vai para a Vercel, nunca a chave em claro. Sem ela a API responde 503 |
| `SUPABASE_SERVICE_ROLE_KEY` | Já existe. Sem ela, 503 |
| `AURA_ADMIN_LIMITE_LEITURAS_MIN` | Opcional. Leituras por minuto, por chave. Padrão 120 |
| `AURA_ADMIN_LIMITE_ACOES_HORA` | Opcional. Ações por hora, por chave. Padrão 20 |
| `AURA_ADMIN_LIMITE_ACOES_DIA` | Opcional. Ações por dia, por chave. Padrão 100 |
| `DOLAR_REAIS` | Já existe (a mesma do painel do Studio). Padrão 5,78 |

Na admin da Koda: `AURA_ADMIN_CHAVE` (a chave em claro, `aak_...`) no `.env` do servidor.

Entrada inválida em `AURA_ADMIN_CHAVES` (id fora de `a-z0-9-` com até 40, hash que não é SHA-256 em hexadecimal, id repetido, mais de 3) é ignorada, com um alerta no log que diz só a posição e o motivo, nunca o conteúdo.

## Cabeçalhos

- `Authorization: Bearer aak_...` em toda chamada.
- Nas ações (POST), também:
  - `Idempotency-Key`: de 8 a 80 caracteres;
  - `X-Koda-Operador`: quem pediu a ação, até 120 caracteres (nas leituras é opcional e vai para a auditoria);
  - `Content-Type: application/json`, corpo até 4 KB com `motivo` (5 a 300 caracteres).

Toda resposta leva `Cache-Control: no-store`.

## Respostas e erros

Sucesso: `{ "dados": ... }`. Erro: `{ "erro": { "codigo", "mensagem" } }`, com a `mensagem` em português, pronta para a tela. Erro 500 nunca traz detalhe.

| Código | HTTP | Quando |
|---|---|---|
| `nao_configurado` | 503 | Sem `AURA_ADMIN_CHAVES` válida ou sem `SUPABASE_SERVICE_ROLE_KEY`. "A API administrativa não está configurada nesta Aura." |
| `nao_autorizado` | 401 | Sem chave ou chave fora da lista. "Chave da API administrativa ausente ou inválida." |
| `limite` | 429 | Passou do limite, com `Retry-After`. "Muitas chamadas. Tente de novo em N s." Vale também para 10 chaves erradas por minuto do mesmo IP |
| `invalido` | 400 | Parâmetro ou campo inválido, sem `Idempotency-Key`, sem operador, corpo grande ou que não é JSON |
| `nao_encontrado` | 404 | "Conta não encontrada." |
| `conflito` | 409 | "Esta chave de idempotência já foi usada em outra ação." (mesma chave com outra ação ou outra conta) |
| `em_andamento` | 409 | "Esta ação ainda está sendo feita. Aguarde um minuto e confira a ficha." |
| `sem_plano` | 409 | "Esta conta não tem plano pago neste produto." |
| `sem_vencimento` | 409 | "Este plano não tem vencimento." |
| `assinatura_no_cartao` | 409 | "Assinatura no cartão renova sozinha: não dá para estender o vencimento." |
| `saldo_insuficiente` | 409 | "O saldo de créditos não pode ficar negativo." |
| `sem_assinatura` | 409 | "Esta conta não tem assinatura no cartão para cancelar." |
| `mercadopago` | 502 | O Mercado Pago falhou. "O Mercado Pago não confirmou o cancelamento. Tente de novo." ou, se parte já foi cancelada, "Parte das assinaturas foi cancelada; tente de novo para terminar." |
| `interno` | 500 | O resto. "Erro interno na Aura. Tente de novo em instantes." |

Mensagens de `invalido` (as exatas do código):

- Cabeçalhos e corpo: "Envie Idempotency-Key com 8 a 80 caracteres."; "Envie X-Koda-Operador (quem pediu a ação, até 120 caracteres)."; "Conta inválida."; "Corpo maior que 4 KB."; "Corpo não é JSON válido."; "Corpo inválido."; "Informe o motivo (5 a 300 caracteres)."; "Campo desconhecido: X." (o corpo só aceita os campos da ação).
- Ações: 'Produto inválido: use "chat" ou "studio".'; "Dias inválidos: um número inteiro de 1 a 365."; "Créditos inválidos: um número inteiro de -1000 a 1000, diferente de zero." Os números têm de ser números JSON inteiros, não texto.
- Leituras: "Página inválida." (1 a 100000); "A busca precisa de pelo menos 2 caracteres (curingas como % e _ não contam)."; "Plano inválido. Use free, pro ou business."; "Mês inválido. Use AAAA-MM."; "Data final inválida. Use AAAA-MM-DD."; "Data inicial inválida. Use AAAA-MM-DD."; "A data final vem antes da inicial."; "O período pode ter até 92 dias."; "Nota inválida. Use like ou dislike."

## Limites

Contados no banco, por chave, em janelas móveis (valem para todas as instâncias da Vercel): 120 leituras por minuto, 20 ações por hora, 100 ações por dia (ajustáveis pelas variáveis acima). A resposta 429 traz `Retry-After` em segundos. Chave errada: 10 por minuto por IP (na memória de cada instância).

Tamanhos: listas de clientes, lista de espera e comentários, 50 por página; `/uso` e `/avaliacoes`, até 92 dias por chamada (padrão 30); `/indicacoes`, as 200 mais novas; `/equipes`, as 100 mais novas; `/studio`, os últimos 6 meses.

## Rotas de leitura

Tudo em UTC (meses e dias). Dinheiro em centavos de real, exceto `custoUsd`.

```ts
type Conta = { id: string; email: string | null };
type Plano = "free" | "pro" | "business";
```

### `GET /saude`

Para conferir a chave, a versão da Aura e o contrato antes de usar o resto. O campo `chave` é o id da entrada de `AURA_ADMIN_CHAVES` que bateu.

```ts
{ ok: true; versao: string; contrato: 1; chave: string }
```

### `GET /lucro?mes=AAAA-MM`

Padrão: o mês corrente. Uma linha por plano e o total.

```ts
type LinhaLucro = { plano: "visitante" | Plano | "studio"; nome: string; contas: number; lugares: number;
  receitaCentavos: number; receitaEstimada: boolean; pedidos: number;
  custoUsd: number;        // IA do chat, do Aura Code, das tarefas e do WhatsApp (usage)
  custoStudioUsd: number;  // vídeos e imagens do Studio de quem está neste plano
  custoCentavos: number;   // (custoUsd + custoStudioUsd) em reais, com a folga do painel
  taxasCentavos: number; lucroCentavos: number };
type Lucro = { mes: string; dolar: number; linhas: LinhaLucro[];
  total: { receitaCentavos: number; custoCentavos: number; taxasCentavos: number; lucroCentavos: number } };
```

Como ler:

- Custo em reais = US$ x dólar x 1,14 (folga e IOF); taxas e impostos = 10,99% da receita. As mesmas contas do painel do Studio.
- A receita do chat (Pro e Business) é estimada (`receitaEstimada: true`): a Aura não guarda o valor pago nem o ciclo do plano do chat, então é lugares pagantes x preço mensal (preço Empresa nas equipes de 10 lugares ou mais). A linha `studio` tem receita real: só pagamentos de produto do Studio.
- `lugares` do Pro conta as contas pagantes sem combo. Um Pro pagante que também é membro ativo de equipe Business conta como Business (a receita do Pro some nesse caso raro).
- Pacote do Studio comprado por Pro ou Business: a receita vai na linha do Studio e o custo dos vídeos, na linha do plano.
- Pacotes de mensagens extras (`produto = 'pacote'`, R$ 29,90) ainda não aparecem no `/lucro`.
- Estorno do Studio desconta no mês em que aconteceu: um mês pode ficar negativo.
- O plano de cada conta é sempre o de hoje, também em `?mes=` de um mês passado (a Aura não guarda o histórico de plano).

### `GET /clientes?busca=&plano=&pagina=`

50 por página, mais novos primeiro. `busca` com 2 ou mais caracteres, em e-mail e nome. `plano`: `free`, `pro` ou `business` (o plano efetivo de hoje). `total` conta o resultado inteiro da busca; página além do fim devolve `itens` vazio com o `total` certo.

```ts
type ClienteNaLista = { id: string; email: string | null; nome: string | null; criadoEm: string; plano: Plano;
  vence: string | null; cartao: boolean; studioPlano: string | null; saldoStudio: number };
type Clientes = { total: number; pagina: number; porPagina: 50; itens: ClienteNaLista[] };
```

### `GET /clientes/{id}`

A ficha da conta. `id` é o UUID da conta. 404 se não existe.

```ts
type Ficha = {
  conta: { id: string; email: string | null; nome: string | null; criadoEm: string };
  chat: { plano: Plano; efetivo: Plano; status: string | null; vence: string | null; cartao: boolean; viaEquipe: boolean;
    proximaRecarga: string | null };   // status null: a conta não tem linha em subscriptions; proximaRecarga preenchida = plano anual, com créditos do Studio todo mês
  studio: { plano: string | null; status: string | null; ciclo: "mensal" | "anual" | null; combo: boolean; vence: string | null;
    cartao: boolean; saldo: number;
    extrato: { id: number; delta: number; motivo: string; ref: string; valorCentavos: number | null; em: string; expiraEm: string | null }[] };  // 50 mais novos
  assinaturasCartao: { id: string; produto: string; status: string; criadaEm: string; atualizadaEm: string }[];  // 50 mais novas
  pagamentos: { id: string; status: string; produto: string; em: string }[];  // 50 mais novos
  uso: { mes: { pedidos: number; custoUsd: number }; dias: { dia: string; pedidos: number; custoUsd: number }[] };  // dias: os últimos 30
  equipe: null | { papel: "gestor" | "membro"; nome: string; assentos: number; usados: number; empresa: boolean;
    membros?: { email: string; papel: "gestor" | "membro"; status: "convidado" | "ativo" }[] };  // membros só para o gestor
  indicacao: { codigo: string | null; indicadoPor: Conta | null; paga: boolean };
  whatsapp: boolean;                           // só se está ligado; o número nunca sai
  code: { projetos: number; publicados: number };  // Aura Code: só a contagem
  acoes: { id: number; em: string; acao: string; operador: string | null; pedido: unknown; status: number | null; resultado: unknown }[];  // as 20 últimas ações da API nesta conta
};
```

`chat.efetivo` é o plano que vale hoje (com tolerância de vencimento e herdando o Business da equipe); `viaEquipe` é verdadeiro quando o Business vem da equipe e não do pagamento próprio.

`cartao` (na ficha, no chat e no Studio, e na lista) é verdadeiro só com `provider_subscription_id` preenchido **e** sem essa assinatura cancelada em `assinaturas_mp`: depois de cancelar, a coluna continua com o id até o aviso do Mercado Pago chegar (e fica nela quando a pessoa passa a pagar por Pix). É a mesma regra do estender vencimento.

### `GET /uso?de=AAAA-MM-DD&ate=AAAA-MM-DD`

Até 92 dias, os dois dias incluídos. Sem `ate`: hoje. Sem `de`: os 30 dias que terminam em `ate`.

```ts
type Uso = { de: string; ate: string; dolar: number;
  total: { pedidos: number; erros: number; custoUsd: number; custoCentavos: number };
  modelos: { provider: string | null; model: string | null; rotulo: string; pedidos: number; erros: number;
    promptTokens: number; completionTokens: number; custoUsd: number; custoCentavos: number }[];
  tipos: { tipo: string; rotulo: string; pedidos: number; custoUsd: number; custoCentavos: number }[];   // chat, compare, synthesis, divergencia, whatsapp, code, tarefas
  dias: { dia: string; pedidos: number; custoUsd: number }[] };
```

Como ler:

- `pedidos` por tipo e por modelo contam só `status = 'ok'`; o custo soma todas as linhas (inclui `parado` e `error` com gasto).
- `dias[].pedidos` vem da tabela `usage` (ok mais parado), então a soma por dia pode passar do total.
- O `/uso` não inclui o custo de visitantes (o `/lucro` tem a linha Visitante).

### `GET /studio`

O Studio de todas as contas nos últimos 6 meses (o mês corrente e os 5 anteriores). Base no painel do dono, com receita e custo corrigidos.

```ts
type Studio = { dolar: number;
  meses: { mes: string;
    receitaCentavos: number;        // só pagamentos de produto do Studio (plano antigo, pacote avulso, combo)
    creditosDoPlano: number;        // créditos que entraram com Pro e Business no mês (sem receita aqui)
    custoUsd: number;               // vídeos (custo_usd) + imagens (preço do modelo)
    vendidos: number; usados: number; vencidos: number; videos: number; imagens: number; falhas: number;
    custoCentavos: number; taxasCentavos: number; lucroCentavos: number }[];
  assinantes: { plano: string; mensal: number; anual: number; combo: number }[];   // planos antigos do Studio que ainda valem
  porModelo: { modelo: string; videos: number }[];
  porModeloDeImagem: { modelo: string; imagens: number }[] };
```

O painel do Studio da própria Aura (`/app/studio/painel`) tem três diferenças para esta rota: soma a receita do chat (Pro e Business) como receita do Studio; não conta o custo das imagens; e lê linha a linha com `.limit(50_000)`, mas o PostgREST corta em 1000 linhas, então num mês movimentado pode somar só parte. A API soma no banco.

### `GET /lista-de-espera?pagina=`

50 por página, mais novos primeiro.

```ts
type Espera = { total: number; pagina: number; porPagina: 50;
  itens: { id: string; nome: string; email: string; whatsapp: string | null; usoPrincipal: string | null; origem: string; em: string }[] };
```

`whatsapp` sai mascarado, só os 4 últimos dígitos ("•••• 4321"); o número inteiro fica na Aura.

### `GET /indicacoes`

`total` e `pagas` contam todas as indicações; `itens` são as 200 mais novas, da mais nova para a mais antiga. `creditos` é a soma dos créditos das duas pontas dessa indicação.

```ts
type Indicacoes = { total: number; pagas: number;
  itens: { indicado: Conta; quemIndicou: Conta; paga: boolean; em: string; creditos: number }[] };
```

### `GET /avaliacoes?de=&ate=&nota=like|dislike&pagina=`

Período como no `/uso` (até 92 dias, padrão 30). `total` conta o período inteiro, sem o filtro `nota`; `modelos` também. Só `comentarios` obedece ao `nota` e à `pagina` (50 por página).

```ts
type Avaliacoes = { de: string; ate: string; total: { likes: number; dislikes: number };
  modelos: { provider: string | null; model: string | null; likes: number; dislikes: number }[];
  pagina: number; porPagina: 50;
  comentarios: { id: string; nota: "like" | "dislike"; comentario: string | null; provider: string | null; model: string | null;
    categoria: string | null; em: string; conta: Conta }[] };
```

O comentário é texto livre de quem avaliou e pode citar a conversa: risco residual aceito. A API nunca devolve o conteúdo da conversa.

### `GET /equipes`

`total` conta todas; `itens` são as 100 mais novas, da mais nova para a mais antiga.

```ts
type Equipes = { total: number;
  itens: { id: string; nome: string; dono: Conta; assentos: number; usados: number; valendo: boolean;
    empresa: boolean;   // 10 lugares ou mais: preço Empresa
    membros: { email: string; papel: "gestor" | "membro"; status: "convidado" | "ativo" }[] }[] };
```

## Ações

Todas pedem `Idempotency-Key`, `X-Koda-Operador` e `motivo`, e respondem `{ "dados": { auditoria, repetida, ... } }`. `auditoria` é o id da linha em `admin_auditoria`; `repetida: true` quer dizer que a resposta é a gravada de uma chamada anterior com a mesma `Idempotency-Key`, sem refazer nada.

### `POST /clientes/{id}/vencimento`

Corpo: `{ "produto": "chat" | "studio", "dias": 1..365, "motivo": "..." }`.

```ts
{ auditoria: number; repetida: boolean; produto: "chat" | "studio"; antes: string | null; depois: string }
```

- Soma `dias` ao vencimento atual (ou a hoje, se já venceu).
- `sem_plano` (409): a conta não tem plano pago nesse produto.
- `sem_vencimento` (409): o plano não tem data de vencimento ("Este plano não tem vencimento.").
- `assinatura_no_cartao` (409): assinatura no cartão renova sozinha. Um cartão já cancelado em `assinaturas_mp` não bloqueia.
- Aviso para a tela: uma extensão longa faz uma compra Pix de outro plano cair em "manter" (o pagamento é ignorado pelo aviso do Mercado Pago). Avise o operador.

### `POST /clientes/{id}/creditos`

Corpo: `{ "delta": -1000..1000 (diferente de 0), "motivo": "..." }`.

```ts
{ auditoria: number; repetida: boolean; delta: number; saldo: number }
```

- Entra como `ajuste` sem `valor_centavos`: não vira receita.
- Não tem prazo próprio, mas em `vencer_creditos_studio` é gasto antes dos créditos do plano (não fica protegido como pacote).
- `saldo_insuficiente` (409): o saldo não pode ficar negativo.

### `POST /clientes/{id}/cancelar-cartao`

Corpo: `{ "produto": "chat" | "studio", "motivo": "..." }`.

```ts
{ auditoria: number; repetida: boolean; canceladas: string[] }   // ids das assinaturas canceladas no Mercado Pago
```

- Cancela no Mercado Pago as assinaturas no cartão da conta para o produto (chat: plano e combo; Studio: studio e combo). O plano em si só cai quando o aviso do Mercado Pago chega.
- `sem_assinatura` (409): não há assinatura para cancelar.
- Falha no meio (502): "Parte das assinaturas foi cancelada; tente de novo para terminar." A auditoria guarda `canceladas`; repetir com a mesma `Idempotency-Key` termina o resto e responde com todas.
- Assinatura que o Mercado Pago não acha (404) conta como cancelada e gera o log `admin_cartao_nao_achado_no_mp`.
- Faz dois GET no Mercado Pago por assinatura antes do cancelamento (um para saber se ela existe e outro dentro do `cancelarAssinatura`), e depois o PUT.

### Idempotência

- Toda ação é idempotente pelo id da auditoria: a `Idempotency-Key` identifica a linha. Mesma chave e mesma ação e conta, já concluída com sucesso: devolve a resposta gravada, com `repetida: true`. Mesma chave com outra ação ou outra conta: 409 `conflito`.
- Mesma chave ainda aberta há menos de 60 s: 409 `em_andamento`. Aberta há mais de 60 s, ou fechada com erro: a linha é reaberta (`tentativas` + 1) e a ação roda de novo.
- Uma ação lenta (o Mercado Pago demorando mais de 60 s) pode rodar em dobro, e se resolve na nova tentativa, sem dinheiro em dobro.
- Use uma `Idempotency-Key` nova para cada clique do operador e a mesma ao repetir depois de um erro de rede ou 5xx.

## Auditoria

Toda chamada com chave válida vira uma linha em `admin_auditoria` (a tabela não é lida por ninguém além do `service_role`; o RLS está ligado e o acesso revogado de `anon` e `authenticated`):

| Coluna | O que guarda |
|---|---|
| `id`, `em` | Número e início da tentativa atual (uma ação reaberta atualiza `em`) |
| `chave_id` | O id da chave usada (`koda-2026-12`), nunca a chave |
| `operador` | O `X-Koda-Operador` (até 120) |
| `tipo`, `rota`, `acao` | `leitura` ou `acao`; a rota sem o prefixo; `vencimento`, `creditos` ou `cancelar-cartao` |
| `alvo` | A conta (UUID), sem chave estrangeira de propósito: o registro fica se a conta for apagada |
| `pedido` | Nas ações, o que foi pedido (produto, dias ou delta, motivo). Nas leituras, só os parâmetros da consulta (`mes`, `busca`, `pagina`...) |
| `status`, `resultado` | O status HTTP final (vazio = em andamento) e, só nas ações, o resultado (antes e depois, saldo, canceladas) ou `{ erro: codigo }` |
| `ip` | O IP de quem chamou |
| `idempotencia` | A `Idempotency-Key` (única) |
| `tentativas`, `fechado_em` | Quantas vezes a linha foi aberta; quando fechou |

Leitura nunca guarda dados devolvidos, só os parâmetros. A ficha mostra as 20 últimas ações da conta em `acoes`.

Chamadas recusadas sem chave válida não entram em `admin_auditoria`: vão só para o log de segurança (`admin_chave_recusada`). Pedidos recusados antes da auditoria (sem `Idempotency-Key`, sem operador, corpo inválido) ficam no log como `admin_pedido_recusado`, sem o corpo.

## Rotação da chave

Faça a cada 90 dias, ou na hora se a chave vazar. Até 3 chaves valem ao mesmo tempo, então nada fica fora do ar:

1. Gere a chave nova: `node scripts/admin-chave.mjs koda-AAAA-MM`. O script só imprime a chave, o hash e a linha pronta; não grava nada.
2. Acrescente a entrada `koda-AAAA-MM:<hash>` em `AURA_ADMIN_CHAVES` na Vercel (separada por vírgula, mantendo a antiga) e publique.
3. Troque `AURA_ADMIN_CHAVE` no `.env` da admin pela chave nova e reinicie a admin.
4. Confira na admin da Koda (logado, `GET /api/ia/situacao`) que o campo `chave` mostra o id novo: é o id que a Aura devolveu em `GET /saude` para a chave em uso.
5. Tire a entrada antiga de `AURA_ADMIN_CHAVES` e publique.

A chave em claro fica só no `.env` da admin; na Vercel entra o hash.

## Banco

A migração `supabase/migrations/2026-12-23_admin_api.sql` (também no fim de `supabase/schema.sql`) cria: as tabelas `admin_auditoria` e `admin_cartoes_cancelados`; as funções `admin_api_abrir`, `admin_api_fechar`, `admin_acao_travar`, `admin_estender_vencimento`, `admin_ajustar_creditos_studio`, `admin_marcar_cartao_cancelado`, `admin_plano_efetivo`, `admin_clientes` e as leituras de lucro, uso, Studio e avaliações; e dois índices por data (`model_requests(created_at)` e `usage(day)`). Todas as funções são `security definer`, com `execute` só para o `service_role`, menos `admin_acao_travar`, que não tem `execute` para ninguém: só é chamada por dentro das funções de ação.

O índice `model_requests_created_idx` é criado sem `concurrently`. Em produção, rode a migração em hora calma, ou crie o índice à parte com `create index concurrently`, fora de transação.
