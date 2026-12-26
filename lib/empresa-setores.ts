/**
 * Central da empresa (2.17.0, pedido do Gui em 25/12): a Aura ajudando em todos os setores, para vários tipos de empresa.
 * Um motor só: cada setor guarda "registros" (tabela empresa_registros, campo dados em jsonb) com os campos abaixo,
 * tem avisos automáticos (calculados aqui, sem IA e sem custo) e um assistente que lê os dados do setor.
 * Serve no navegador e no servidor (sem segredos aqui).
 */

export type PerfilId = "franquias" | "agencia" | "comercio" | "servicos" | "industria" | "outro";
export type SetorId =
  | "estoque" | "vendas" | "financeiro" | "unidades" | "agencia" | "atendimento" | "pessoas"
  // 2.21.0 (pedido do Gui em 26/12: a Aura em todos os setores, com relatórios e suporte para franqueados)
  | "trafego" | "pre_vendas" | "pos_vendas" | "suporte_rede" | "engenharia" | "desenvolvimento" | "diretoria";
/** "mes" = AAAA-MM (resultado de campanha por mês). */
export type TipoCampo = "texto" | "numero" | "dinheiro" | "data" | "mes" | "opcao" | "longo";
export type Campo = { id: string; nome: string; tipo: TipoCampo; opcoes?: string[]; obrigatorio?: boolean; lista?: boolean };
export type TipoRegistro = { id: string; nome: string; plural: string; campos: Campo[] };
export type Acao = { id: string; nome: string; pedido: string };
export type Setor = { id: SetorId; nome: string; descricao: string; tipos: TipoRegistro[]; acoes: Acao[] };
export type Registro = { id: string; setor: SetorId; tipo: string; dados: Record<string, string | number | null>; updated_at?: string };
export type Aviso = { setor: SetorId; nivel: "alerta" | "atencao"; texto: string; id?: string };

export const PERFIS: { id: PerfilId; nome: string; descricao: string; setores: SetorId[] }[] = [
  { id: "franquias", nome: "Rede de franquias ou várias lojas", descricao: "Unidades, metas por unidade, comunicados para a rede e números de cada loja.", setores: ["unidades", "trafego", "pre_vendas", "vendas", "pos_vendas", "suporte_rede", "financeiro", "diretoria", "atendimento", "pessoas"] },
  { id: "agencia", nome: "Agência ou time de marketing", descricao: "Clientes, calendário de conteúdo, aprovação de peças e relatórios.", setores: ["agencia", "trafego", "vendas", "financeiro", "diretoria", "atendimento", "pessoas"] },
  { id: "comercio", nome: "Comércio, loja ou e-commerce", descricao: "Estoque com alerta de falta, sugestão de compra, vendas e caixa.", setores: ["estoque", "trafego", "vendas", "pos_vendas", "financeiro", "atendimento", "pessoas"] },
  { id: "servicos", nome: "Serviços e atendimento", descricao: "Clínicas, escritórios, oficinas, salões: clientes, propostas, contas e respostas prontas.", setores: ["pre_vendas", "vendas", "pos_vendas", "financeiro", "atendimento", "pessoas"] },
  { id: "industria", nome: "Indústria ou distribuidora", descricao: "Estoque de produtos e insumos, pedidos de clientes, contas e equipe.", setores: ["estoque", "vendas", "engenharia", "financeiro", "diretoria", "pessoas"] },
  { id: "outro", nome: "Outro tipo de empresa", descricao: "Comece com vendas e financeiro e ligue o resto quando quiser.", setores: ["vendas", "financeiro", "atendimento"] },
];

const ETAPAS = ["Novo", "Conversando", "Proposta enviada", "Ganho", "Perdido"];

export const SETORES: Setor[] = [
  {
    id: "estoque",
    nome: "Estoque",
    descricao: "Produtos, entradas e saídas, alerta de falta e sugestão de compra. Importa planilha e nota fiscal (XML).",
    tipos: [
      {
        id: "produto",
        nome: "Produto",
        plural: "Produtos",
        campos: [
          { id: "nome", nome: "Produto", tipo: "texto", obrigatorio: true, lista: true },
          { id: "codigo", nome: "Código", tipo: "texto", lista: true },
          { id: "quantidade", nome: "Quantidade", tipo: "numero", lista: true },
          { id: "minimo", nome: "Mínimo", tipo: "numero", lista: true },
          { id: "unidade_medida", nome: "Unidade (un, kg, cx)", tipo: "texto" },
          { id: "custo", nome: "Custo", tipo: "dinheiro" },
          { id: "preco", nome: "Preço de venda", tipo: "dinheiro", lista: true },
          { id: "fornecedor", nome: "Fornecedor", tipo: "texto" },
          { id: "local", nome: "Loja ou depósito", tipo: "texto" },
        ],
      },
      {
        id: "movimento",
        nome: "Movimento",
        plural: "Entradas e saídas",
        campos: [
          { id: "produto", nome: "Produto", tipo: "texto", obrigatorio: true, lista: true },
          { id: "tipo", nome: "Tipo", tipo: "opcao", opcoes: ["Entrada", "Saída"], obrigatorio: true, lista: true },
          { id: "quantidade", nome: "Quantidade", tipo: "numero", obrigatorio: true, lista: true },
          { id: "data", nome: "Data", tipo: "data", lista: true },
          { id: "obs", nome: "Observação", tipo: "texto" },
        ],
      },
    ],
    acoes: [
      { id: "comprar", nome: "O que comprar esta semana?", pedido: "Liste o que preciso comprar agora (abaixo do mínimo ou que vai acabar pelo ritmo de saídas), com quantidade sugerida, fornecedor e custo estimado. Termine com o total." },
      { id: "parados", nome: "Produtos parados", pedido: "Quais produtos estão parados (sem saída recente) ou com estoque alto demais? Sugira o que fazer com cada um (promoção, kit, devolução)." },
      { id: "valor", nome: "Quanto vale o estoque?", pedido: "Calcule o valor do estoque a custo e a preço de venda, a margem média e os 5 produtos que mais prendem dinheiro." },
    ],
  },
  {
    id: "vendas",
    nome: "Vendas",
    descricao: "Funil de clientes, próximos contatos e propostas escritas pela IA.",
    tipos: [
      {
        id: "contato",
        nome: "Cliente ou oportunidade",
        plural: "Funil de vendas",
        campos: [
          { id: "nome", nome: "Nome", tipo: "texto", obrigatorio: true, lista: true },
          { id: "empresa", nome: "Empresa", tipo: "texto", lista: true },
          { id: "etapa", nome: "Etapa", tipo: "opcao", opcoes: ETAPAS, lista: true },
          { id: "valor", nome: "Valor", tipo: "dinheiro", lista: true },
          { id: "proximo_contato", nome: "Próximo contato", tipo: "data", lista: true },
          { id: "telefone", nome: "Telefone ou e-mail", tipo: "texto" },
          { id: "origem", nome: "De onde veio", tipo: "texto" },
          { id: "unidade", nome: "Unidade ou vendedor", tipo: "texto" },
          { id: "obs", nome: "Anotações", tipo: "longo" },
        ],
      },
    ],
    acoes: [
      { id: "hoje", nome: "Quem chamar hoje?", pedido: "Monte a lista de quem chamar hoje, em ordem de prioridade (próximo contato vencido, maior valor, proposta parada), com uma mensagem curta de WhatsApp para cada um." },
      { id: "funil", nome: "Como está o funil?", pedido: "Resuma o funil: quantos por etapa, valor total em negociação, taxa de ganho, onde os clientes estão travando e 3 ações para vender mais este mês." },
      { id: "proposta", nome: "Escrever uma proposta", pedido: "Escreva uma proposta comercial curta e profissional para o cliente com proposta em aberto de maior valor, usando as anotações dele." },
    ],
  },
  {
    id: "financeiro",
    nome: "Financeiro",
    descricao: "Contas a pagar e a receber, vencimentos e resumo do caixa.",
    tipos: [
      {
        id: "lancamento",
        nome: "Conta",
        plural: "Contas a pagar e receber",
        campos: [
          { id: "descricao", nome: "Descrição", tipo: "texto", obrigatorio: true, lista: true },
          { id: "tipo", nome: "Tipo", tipo: "opcao", opcoes: ["A pagar", "A receber"], obrigatorio: true, lista: true },
          { id: "valor", nome: "Valor", tipo: "dinheiro", obrigatorio: true, lista: true },
          { id: "vencimento", nome: "Vencimento", tipo: "data", lista: true },
          { id: "status", nome: "Situação", tipo: "opcao", opcoes: ["Em aberto", "Pago"], lista: true },
          { id: "categoria", nome: "Categoria", tipo: "texto" },
          { id: "unidade", nome: "Unidade ou centro de custo", tipo: "texto" },
        ],
      },
    ],
    acoes: [
      { id: "semana", nome: "Contas da semana", pedido: "Liste as contas a pagar e a receber dos próximos 7 dias e as vencidas, com o saldo previsto." },
      { id: "caixa", nome: "Previsão de caixa (30 dias)", pedido: "Faça a previsão de caixa dos próximos 30 dias semana a semana, mostre onde o caixa aperta e sugira o que antecipar ou adiar." },
      { id: "gastos", nome: "Onde estou gastando?", pedido: "Agrupe as despesas por categoria e unidade, mostre as maiores e sugira 3 cortes possíveis." },
    ],
  },
  {
    id: "unidades",
    nome: "Unidades da rede",
    descricao: "Cada franquia ou loja com meta, faturamento, leads e responsável. Ranking e comunicados para a rede.",
    tipos: [
      {
        id: "unidade",
        nome: "Unidade",
        plural: "Unidades",
        campos: [
          { id: "nome", nome: "Unidade", tipo: "texto", obrigatorio: true, lista: true },
          { id: "cidade", nome: "Cidade", tipo: "texto", lista: true },
          { id: "responsavel", nome: "Responsável", tipo: "texto", lista: true },
          { id: "meta_mes", nome: "Meta do mês", tipo: "dinheiro", lista: true },
          { id: "faturamento_mes", nome: "Faturado no mês", tipo: "dinheiro", lista: true },
          { id: "leads_mes", nome: "Leads no mês", tipo: "numero" },
          { id: "vendas_mes", nome: "Vendas no mês", tipo: "numero" },
          { id: "situacao", nome: "Situação", tipo: "opcao", opcoes: ["Ativa", "Implantação", "Pausada"] },
          { id: "obs", nome: "Anotações", tipo: "longo" },
        ],
      },
    ],
    acoes: [
      { id: "ranking", nome: "Ranking e quem precisa de ajuda", pedido: "Monte o ranking das unidades por % da meta atingida (proporcional ao dia do mês), conversão de leads em vendas e ticket médio. Aponte as que precisam de ajuda e o que fazer com cada uma." },
      { id: "comunicado", nome: "Comunicado para a rede", pedido: "Escreva um comunicado curto para os franqueados com os destaques do mês, parabenizando as melhores unidades e com 3 orientações práticas para as outras." },
      { id: "relatorio", nome: "Relatório por unidade", pedido: "Escreva um relatório curto para cada unidade, com os números dela, comparação com a mediana da rede (sem citar outras unidades pelo nome) e 2 ações para o próximo mês." },
    ],
  },
  {
    id: "agencia",
    nome: "Clientes da agência",
    descricao: "Clientes, calendário de conteúdo e aprovação de peças, com relatórios para o cliente.",
    tipos: [
      {
        id: "cliente",
        nome: "Cliente",
        plural: "Clientes",
        campos: [
          { id: "nome", nome: "Cliente", tipo: "texto", obrigatorio: true, lista: true },
          { id: "segmento", nome: "Segmento", tipo: "texto", lista: true },
          { id: "verba_mes", nome: "Verba de anúncios no mês", tipo: "dinheiro", lista: true },
          { id: "fee", nome: "Valor do contrato", tipo: "dinheiro", lista: true },
          { id: "responsavel", nome: "Responsável", tipo: "texto" },
          { id: "tom", nome: "Tom de voz e regras da marca", tipo: "longo" },
        ],
      },
      {
        id: "peca",
        nome: "Peça ou post",
        plural: "Calendário e aprovações",
        campos: [
          { id: "titulo", nome: "Peça", tipo: "texto", obrigatorio: true, lista: true },
          { id: "cliente", nome: "Cliente", tipo: "texto", lista: true },
          { id: "canal", nome: "Canal", tipo: "opcao", opcoes: ["Instagram", "TikTok", "Facebook", "LinkedIn", "YouTube", "Anúncio", "E-mail", "Site"], lista: true },
          { id: "data", nome: "Publicar em", tipo: "data", lista: true },
          { id: "status", nome: "Situação", tipo: "opcao", opcoes: ["Ideia", "Produzindo", "Aguardando aprovação", "Aprovada", "Publicada"], lista: true },
          { id: "texto", nome: "Legenda ou roteiro", tipo: "longo" },
        ],
      },
    ],
    acoes: [
      { id: "calendario", nome: "Calendário do mês", pedido: "Monte o calendário de conteúdo do próximo mês para o cliente com mais verba, com 12 posts (data, canal, tema, gancho e formato), respeitando o tom de voz dele." },
      { id: "relatorio", nome: "Relatório para o cliente", pedido: "Escreva o relatório mensal para cada cliente: o que foi publicado, o que está aguardando aprovação, próximos passos. Linguagem simples, sem jargão." },
      { id: "atrasos", nome: "O que está atrasado?", pedido: "Liste as peças atrasadas ou paradas aguardando aprovação há mais de 2 dias, por cliente, e escreva a mensagem de cobrança de aprovação para cada cliente." },
    ],
  },
  {
    id: "atendimento",
    nome: "Atendimento",
    descricao: "Respostas prontas da empresa. A IA usa estas respostas para responder clientes do jeito da empresa.",
    tipos: [
      {
        id: "resposta",
        nome: "Resposta pronta",
        plural: "Respostas prontas",
        campos: [
          { id: "pergunta", nome: "Pergunta do cliente", tipo: "texto", obrigatorio: true, lista: true },
          { id: "resposta", nome: "Resposta da empresa", tipo: "longo", obrigatorio: true },
          { id: "categoria", nome: "Assunto", tipo: "texto", lista: true },
        ],
      },
    ],
    acoes: [
      { id: "faltam", nome: "Que respostas estão faltando?", pedido: "Pelo tipo de empresa e pelas respostas que já existem, liste 10 perguntas comuns de clientes que ainda não têm resposta pronta e escreva uma sugestão de resposta para cada." },
      { id: "melhorar", nome: "Melhorar as respostas", pedido: "Revise as respostas prontas: deixe mais claras, curtas e educadas, sem mudar regras nem valores. Mostre antes e depois só das que mudaram." },
    ],
  },
  {
    id: "pessoas",
    nome: "Pessoas e equipe",
    descricao: "Quem trabalha onde, integração de novos, vagas e políticas da empresa.",
    tipos: [
      {
        id: "colaborador",
        nome: "Pessoa",
        plural: "Equipe",
        campos: [
          { id: "nome", nome: "Nome", tipo: "texto", obrigatorio: true, lista: true },
          { id: "cargo", nome: "Cargo", tipo: "texto", lista: true },
          { id: "unidade", nome: "Unidade ou setor", tipo: "texto", lista: true },
          { id: "admissao", nome: "Admissão", tipo: "data", lista: true },
          { id: "situacao", nome: "Situação", tipo: "opcao", opcoes: ["Ativo", "Férias", "Afastado", "Desligado"] },
        ],
      },
    ],
    acoes: [
      { id: "vaga", nome: "Descrição de vaga", pedido: "Escreva uma descrição de vaga atraente e honesta para o cargo que mais aparece na equipe, com responsabilidades, requisitos e o que a empresa oferece (deixe em branco o que eu não informei)." },
      { id: "integracao", nome: "Plano de integração", pedido: "Monte um plano de integração de 30 dias para a próxima pessoa contratada: primeiro dia, primeira semana e primeiro mês, com responsáveis por cargo." },
      { id: "politicas", nome: "Rascunho de políticas", pedido: "Escreva um rascunho simples de políticas internas (horário, férias, uso de celular, atendimento ao cliente, uso de IA). Marque o que precisa de revisão jurídica." },
    ],
  },
  {
    id: "trafego",
    nome: "Marketing e tráfego",
    descricao: "Resultado das campanhas por unidade e por mês: CTR, CPC, CPL, custo por MQL, ROAS e CAC calculados sozinhos. Base dos relatórios automáticos dos franqueados.",
    tipos: [
      {
        id: "resultado",
        nome: "Resultado de campanha",
        plural: "Resultados de campanha",
        campos: [
          { id: "mes", nome: "Mês", tipo: "mes", obrigatorio: true, lista: true },
          { id: "unidade", nome: "Unidade ou cliente", tipo: "texto", lista: true },
          { id: "canal", nome: "Canal", tipo: "opcao", opcoes: ["Meta Ads", "Google Ads", "TikTok Ads", "LinkedIn Ads", "Orgânico", "Outro"], lista: true },
          { id: "campanha", nome: "Campanha", tipo: "texto" },
          { id: "investimento", nome: "Investimento", tipo: "dinheiro", lista: true },
          { id: "impressoes", nome: "Impressões", tipo: "numero" },
          { id: "cliques", nome: "Cliques", tipo: "numero" },
          { id: "leads", nome: "Leads", tipo: "numero", lista: true },
          { id: "mql", nome: "MQL (lead qualificado pelo marketing)", tipo: "numero" },
          { id: "sql", nome: "SQL (aceito por vendas)", tipo: "numero" },
          { id: "vendas", nome: "Vendas", tipo: "numero" },
          { id: "receita", nome: "Receita das vendas", tipo: "dinheiro" },
          { id: "obs", nome: "Anotações", tipo: "longo" },
        ],
      },
    ],
    acoes: [
      { id: "verba", nome: "Onde pôr e onde cortar verba", pedido: "Compare as unidades e os canais do último mês com dados: CPL, custo por MQL, ROAS e CAC. Diga onde aumentar, manter e cortar verba, com o motivo em números, e o que testar no mês seguinte." },
      { id: "relatorio", nome: "Relatório de tráfego da rede", pedido: "Escreva o relatório de tráfego do último mês com dados: totais da rede, evolução sobre o mês anterior, melhores e piores unidades por custo por MQL e ROAS, e 5 ações práticas." },
      { id: "funil", nome: "Onde o funil vaza", pedido: "Para cada unidade, mostre o funil do último mês (impressões → cliques → leads → MQL → SQL → vendas) com as taxas de cada passagem e aponte a etapa que mais perde comparada à mediana da rede." },
    ],
  },
  {
    id: "pre_vendas",
    nome: "Pré-vendas",
    descricao: "Leads chegando, qualificação (MQL e SQL) e tempo até o primeiro contato.",
    tipos: [
      {
        id: "lead",
        nome: "Lead",
        plural: "Leads",
        campos: [
          { id: "nome", nome: "Nome", tipo: "texto", obrigatorio: true, lista: true },
          { id: "contato", nome: "Telefone ou e-mail", tipo: "texto" },
          { id: "unidade", nome: "Unidade", tipo: "texto", lista: true },
          { id: "origem", nome: "Origem", tipo: "opcao", opcoes: ["Meta Ads", "Google Ads", "Site", "WhatsApp", "Indicação", "Evento", "Outro"], lista: true },
          { id: "status", nome: "Situação", tipo: "opcao", opcoes: ["Novo", "Em qualificação", "MQL", "SQL", "Descartado"], lista: true },
          { id: "chegou", nome: "Chegou em", tipo: "data", lista: true },
          { id: "primeiro_contato", nome: "Primeiro contato em", tipo: "data" },
          { id: "motivo", nome: "Motivo do descarte", tipo: "texto" },
        ],
      },
    ],
    acoes: [
      { id: "fila", nome: "Quem chamar primeiro", pedido: "Liste os leads novos e em qualificação por prioridade (mais antigos sem contato primeiro), com uma mensagem curta de primeiro contato para cada origem." },
      { id: "qualidade", nome: "Qualidade dos leads por origem", pedido: "Por origem e por unidade, calcule % de MQL, % de SQL, motivos de descarte mais comuns e tempo médio até o primeiro contato. Diga o que mudar." },
    ],
  },
  {
    id: "pos_vendas",
    nome: "Pós-vendas",
    descricao: "Clientes depois da compra: chamados, garantia, satisfação (NPS) e indicação.",
    tipos: [
      {
        id: "chamado",
        nome: "Chamado de cliente",
        plural: "Chamados de clientes",
        campos: [
          { id: "cliente", nome: "Cliente", tipo: "texto", obrigatorio: true, lista: true },
          { id: "unidade", nome: "Unidade", tipo: "texto", lista: true },
          { id: "assunto", nome: "Assunto", tipo: "texto", lista: true },
          { id: "tipo", nome: "Tipo", tipo: "opcao", opcoes: ["Dúvida", "Garantia", "Manutenção", "Reclamação", "Elogio"], lista: true },
          { id: "status", nome: "Situação", tipo: "opcao", opcoes: ["Aberto", "Em andamento", "Resolvido"], lista: true },
          { id: "aberto_em", nome: "Aberto em", tipo: "data" },
          { id: "nps", nome: "Nota de 0 a 10", tipo: "numero" },
          { id: "obs", nome: "Detalhes", tipo: "longo" },
        ],
      },
    ],
    acoes: [
      { id: "nps", nome: "NPS e o que corrigir", pedido: "Calcule o NPS por unidade (promotores 9-10, detratores 0-6), liste os assuntos dos detratores e sugira 3 correções. Escreva uma mensagem pedindo indicação para os promotores." },
      { id: "atrasados", nome: "Chamados parados", pedido: "Liste os chamados abertos e em andamento do mais antigo para o mais novo, com o próximo passo e uma resposta pronta para o cliente." },
    ],
  },
  {
    id: "suporte_rede",
    nome: "Suporte aos franqueados",
    descricao: "Base de respostas da rede e chamados dos franqueados. Pelo link de suporte, a Aura responde sozinha com a base e abre chamado quando não souber.",
    tipos: [
      {
        id: "chamado",
        nome: "Chamado de franqueado",
        plural: "Chamados",
        campos: [
          { id: "unidade", nome: "Unidade", tipo: "texto", obrigatorio: true, lista: true },
          { id: "assunto", nome: "Pergunta ou problema", tipo: "texto", obrigatorio: true, lista: true },
          { id: "categoria", nome: "Assunto", tipo: "opcao", opcoes: ["Marketing", "Vendas", "Financeiro", "Sistemas", "Operação", "Jurídico", "Outro"], lista: true },
          { id: "status", nome: "Situação", tipo: "opcao", opcoes: ["Respondido pela Aura", "Aberto", "Em andamento", "Resolvido"], lista: true },
          { id: "aberto_em", nome: "Aberto em", tipo: "data" },
          { id: "resposta", nome: "Resposta", tipo: "longo" },
        ],
      },
      {
        id: "artigo",
        nome: "Resposta da base",
        plural: "Base de respostas",
        campos: [
          { id: "pergunta", nome: "Pergunta do franqueado", tipo: "texto", obrigatorio: true, lista: true },
          { id: "resposta", nome: "Resposta da franqueadora", tipo: "longo", obrigatorio: true },
          { id: "categoria", nome: "Assunto", tipo: "opcao", opcoes: ["Marketing", "Vendas", "Financeiro", "Sistemas", "Operação", "Jurídico", "Outro"], lista: true },
        ],
      },
    ],
    acoes: [
      { id: "base", nome: "O que falta na base", pedido: "Pelos chamados abertos e resolvidos, liste as perguntas que se repetem e ainda não estão na base de respostas, com uma sugestão de resposta para cada (marque o que precisa ser confirmado pela franqueadora)." },
      { id: "fila", nome: "Responder os chamados abertos", pedido: "Para cada chamado aberto, escreva uma resposta usando a base de respostas. Quando a base não cobrir, diga quem da franqueadora deve responder e o que perguntar." },
    ],
  },
  {
    id: "engenharia",
    nome: "Engenharia e projetos",
    descricao: "Projetos, obras e instalações com etapa, prazo e custo previsto contra o real.",
    tipos: [
      {
        id: "projeto",
        nome: "Projeto",
        plural: "Projetos",
        campos: [
          { id: "nome", nome: "Projeto ou obra", tipo: "texto", obrigatorio: true, lista: true },
          { id: "cliente", nome: "Cliente", tipo: "texto", lista: true },
          { id: "unidade", nome: "Unidade", tipo: "texto" },
          { id: "responsavel", nome: "Responsável técnico", tipo: "texto" },
          { id: "etapa", nome: "Etapa", tipo: "opcao", opcoes: ["Levantamento", "Projeto", "Aprovação", "Execução", "Vistoria", "Concluído"], lista: true },
          { id: "prazo", nome: "Prazo", tipo: "data", lista: true },
          { id: "orcamento", nome: "Custo previsto", tipo: "dinheiro" },
          { id: "custo_real", nome: "Custo até agora", tipo: "dinheiro" },
          { id: "obs", nome: "Pendências", tipo: "longo" },
        ],
      },
    ],
    acoes: [
      { id: "cronograma", nome: "Cronograma e riscos", pedido: "Monte o cronograma dos projetos abertos por prazo, marque os atrasados e os que estouraram o custo previsto, e diga o próximo passo de cada um." },
      { id: "checklist", nome: "Checklist da etapa", pedido: "Para cada projeto, escreva um checklist curto do que precisa estar pronto para passar para a próxima etapa (marque o que depende de norma ou da concessionária para conferir)." },
    ],
  },
  {
    id: "desenvolvimento",
    nome: "Desenvolvimento e TI",
    descricao: "Pedidos de sistema, erros e melhorias, com prioridade e prazo.",
    tipos: [
      {
        id: "item",
        nome: "Item",
        plural: "Fila de desenvolvimento",
        campos: [
          { id: "titulo", nome: "O que é", tipo: "texto", obrigatorio: true, lista: true },
          { id: "tipo", nome: "Tipo", tipo: "opcao", opcoes: ["Erro", "Melhoria", "Função nova", "Infraestrutura"], lista: true },
          { id: "prioridade", nome: "Prioridade", tipo: "opcao", opcoes: ["Alta", "Média", "Baixa"], lista: true },
          { id: "status", nome: "Situação", tipo: "opcao", opcoes: ["A fazer", "Fazendo", "Em teste", "Pronto"], lista: true },
          { id: "responsavel", nome: "Responsável", tipo: "texto" },
          { id: "prazo", nome: "Prazo", tipo: "data" },
          { id: "detalhes", nome: "Detalhes", tipo: "longo" },
        ],
      },
    ],
    acoes: [
      { id: "sprint", nome: "Planejar as próximas 2 semanas", pedido: "Monte um plano de 2 semanas com os itens abertos: erros de prioridade alta primeiro, depois o que destrava mais gente. Diga o que fica de fora e por quê." },
      { id: "historia", nome: "Escrever as tarefas direito", pedido: "Reescreva os itens abertos como tarefas claras: problema, o que se espera, como testar. Marque o que está vago e precisa de resposta de quem pediu." },
    ],
  },
  {
    id: "diretoria",
    nome: "Diretoria",
    descricao: "Metas e indicadores da empresa. O assistente da diretoria lê todos os setores ligados para montar o resumo executivo.",
    tipos: [
      {
        id: "indicador",
        nome: "Indicador",
        plural: "Metas e indicadores",
        campos: [
          { id: "nome", nome: "Indicador", tipo: "texto", obrigatorio: true, lista: true },
          { id: "area", nome: "Área", tipo: "opcao", opcoes: ["Vendas", "Marketing", "Financeiro", "Operação", "Pessoas", "Expansão", "Outro"], lista: true },
          { id: "meta", nome: "Meta", tipo: "numero", lista: true },
          { id: "realizado", nome: "Realizado", tipo: "numero", lista: true },
          { id: "prazo", nome: "Prazo", tipo: "data" },
          { id: "responsavel", nome: "Responsável", tipo: "texto" },
        ],
      },
    ],
    acoes: [
      { id: "resumo", nome: "Resumo executivo", pedido: "Monte o resumo executivo da empresa com os dados de todos os setores: o que está bem, o que preocupa (com números), as 3 decisões que precisam ser tomadas agora e quem é responsável por cada uma." },
      { id: "reuniao", nome: "Pauta da reunião de diretoria", pedido: "Monte a pauta da próxima reunião de diretoria: indicadores fora da meta, riscos dos setores e decisões pendentes, com tempo sugerido para cada item." },
    ],
  },
];

export const setor = (id: string) => SETORES.find((s) => s.id === id) ?? null;
export const tipoDe = (s: Setor, tipo: string) => s.tipos.find((t) => t.id === tipo) ?? null;

/** Número de um campo (aceita "1.234,56" e "1234.56"). */
export function num(v: unknown): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v !== "string") return 0;
  const s = v.trim().replace(/[R$\s]/g, "");
  const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
  return Number.isFinite(n) ? n : 0;
}

const diasAte = (iso: unknown, hoje: Date) => {
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = Date.parse(iso + "T12:00:00");
  const h = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 12);
  return Math.round((d - h) / 86_400_000);
};

/** Avisos automáticos (rotinas sem IA): o que precisa de atenção hoje em cada setor ligado. */
export function avisos(registros: Registro[], ligados: SetorId[], hoje = new Date()): Aviso[] {
  const out: Aviso[] = [];
  const on = new Set(ligados);
  const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  for (const r of registros) {
    const d = r.dados;
    if (r.setor === "estoque" && on.has("estoque") && r.tipo === "produto") {
      const q = num(d.quantidade);
      const m = num(d.minimo);
      if (m > 0 && q <= 0) out.push({ setor: "estoque", nivel: "alerta", texto: `${d.nome}: acabou (mínimo ${m}).`, id: r.id });
      else if (m > 0 && q < m) out.push({ setor: "estoque", nivel: "atencao", texto: `${d.nome}: ${q} em estoque, abaixo do mínimo de ${m}.`, id: r.id });
    }
    if (r.setor === "financeiro" && on.has("financeiro") && d.status !== "Pago") {
      const dias = diasAte(d.vencimento, hoje);
      if (dias === null) continue;
      const tipo = d.tipo === "A receber" ? "a receber" : "a pagar";
      if (dias < 0) out.push({ setor: "financeiro", nivel: "alerta", texto: `${d.descricao}: ${brl(num(d.valor))} ${tipo} venceu há ${-dias} dia(s).`, id: r.id });
      else if (dias <= 3) out.push({ setor: "financeiro", nivel: "atencao", texto: `${d.descricao}: ${brl(num(d.valor))} ${tipo} ${dias === 0 ? "vence hoje" : `vence em ${dias} dia(s)`}.`, id: r.id });
    }
    if (r.setor === "vendas" && on.has("vendas") && d.etapa !== "Ganho" && d.etapa !== "Perdido") {
      const dias = diasAte(d.proximo_contato, hoje);
      if (dias !== null && dias <= 0) out.push({ setor: "vendas", nivel: dias < 0 ? "alerta" : "atencao", texto: `${d.nome}: ${dias < 0 ? `contato atrasado há ${-dias} dia(s)` : "chamar hoje"}.`, id: r.id });
    }
    if (r.setor === "unidades" && on.has("unidades")) {
      const meta = num(d.meta_mes);
      if (meta > 0) {
        const fim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate();
        const esperado = meta * (hoje.getDate() / fim);
        const feito = num(d.faturamento_mes);
        if (hoje.getDate() >= 7 && feito < esperado * 0.7) out.push({ setor: "unidades", nivel: "atencao", texto: `${d.nome}: ${Math.round((feito / meta) * 100)}% da meta, abaixo do ritmo do mês.`, id: r.id });
      }
    }
    if (r.setor === "agencia" && on.has("agencia") && r.tipo === "peca" && d.status !== "Publicada") {
      const dias = diasAte(d.data, hoje);
      if (dias !== null && dias < 0) out.push({ setor: "agencia", nivel: "alerta", texto: `${d.titulo}${d.cliente ? ` (${d.cliente})` : ""}: data de publicação passou.`, id: r.id });
      else if (d.status === "Aguardando aprovação" && dias !== null && dias <= 2) out.push({ setor: "agencia", nivel: "atencao", texto: `${d.titulo}${d.cliente ? ` (${d.cliente})` : ""}: ainda sem aprovação e publica em ${dias} dia(s).`, id: r.id });
    }
  }
  out.push(...avisosNovos(registros, on, hoje));
  return out.sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === "alerta" ? -1 : 1));
}

/** Resumo em texto dos registros de um setor, para o assistente (limitado para não gastar demais). */
export function resumoParaIa(s: Setor, registros: Registro[], max = 18_000): string {
  const partes: string[] = [];
  for (const t of s.tipos) {
    const lista = registros.filter((r) => r.setor === s.id && r.tipo === t.id);
    if (!lista.length) continue;
    partes.push(`## ${t.plural} (${lista.length})`);
    partes.push(t.campos.map((c) => c.nome).join(" | "));
    for (const r of lista) partes.push(t.campos.map((c) => String(r.dados[c.id] ?? "").replace(/\s+/g, " ").slice(0, 300)).join(" | "));
  }
  const txt = partes.join("\n");
  return txt.length > max ? txt.slice(0, max) + "\n[...lista cortada por tamanho]" : txt;
}

/** Avisos dos setores de 2.21.0 (tráfego, pré e pós-vendas, suporte, engenharia, desenvolvimento, diretoria). */
function avisosNovos(registros: Registro[], on: Set<SetorId>, hoje: Date): Aviso[] {
  const out: Aviso[] = [];
  const abertoHa = (d: unknown) => {
    const x = diasAte(d, hoje);
    return x === null ? null : -x;
  };
  if (on.has("trafego")) {
    // Mês fechado mais recente com dados: CPL e custo por MQL de cada unidade contra a mediana da rede.
    const res = registros.filter((r) => r.setor === "trafego" && r.tipo === "resultado");
    const meses = [...new Set(res.map((r) => String(r.dados.mes ?? "")).filter(Boolean))].sort();
    const mes = meses[meses.length - 1];
    if (mes) {
      const porUnidade = new Map<string, { inv: number; leads: number; mql: number; receita: number }>();
      for (const r of res.filter((x) => x.dados.mes === mes)) {
        const u = String(r.dados.unidade ?? "") || "Geral";
        const a = porUnidade.get(u) ?? { inv: 0, leads: 0, mql: 0, receita: 0 };
        a.inv += num(r.dados.investimento);
        a.leads += num(r.dados.leads);
        a.mql += num(r.dados.mql);
        a.receita += num(r.dados.receita);
        porUnidade.set(u, a);
      }
      const cpls = [...porUnidade.values()].filter((a) => a.inv > 0 && a.leads > 0).map((a) => a.inv / a.leads);
      const med = mediana(cpls);
      for (const [u, a] of porUnidade) {
        if (a.inv > 0 && a.leads === 0) out.push({ setor: "trafego", nivel: "alerta", texto: `${u}: investiu em ${mes} e não teve nenhum lead.` });
        else if (med && cpls.length >= 3 && a.leads > 0 && a.inv / a.leads > med * 1.5) out.push({ setor: "trafego", nivel: "atencao", texto: `${u}: CPL de ${brl(a.inv / a.leads)} em ${mes}, 50% acima da mediana da rede (${brl(med)}).` });
        if (a.leads >= 10 && a.mql === 0) out.push({ setor: "trafego", nivel: "atencao", texto: `${u}: ${a.leads} leads em ${mes} e nenhum MQL marcado. Falta qualificar ou o público está errado.` });
        if (a.inv > 0 && a.receita > 0 && a.receita < a.inv) out.push({ setor: "trafego", nivel: "atencao", texto: `${u}: ROAS de ${(a.receita / a.inv).toFixed(2).replace(".", ",")} em ${mes}, a receita não pagou o investimento.` });
      }
    }
  }
  for (const r of registros) {
    const d = r.dados;
    if (r.setor === "pre_vendas" && on.has("pre_vendas") && (d.status === "Novo" || d.status === "Em qualificação") && !d.primeiro_contato) {
      const dias = abertoHa(d.chegou);
      if (dias !== null && dias >= 1) out.push({ setor: "pre_vendas", nivel: dias >= 2 ? "alerta" : "atencao", texto: `${d.nome}: lead sem primeiro contato há ${dias} dia(s).`, id: r.id });
    }
    if (r.setor === "pos_vendas" && on.has("pos_vendas")) {
      const dias = abertoHa(d.aberto_em);
      if (d.status !== "Resolvido" && dias !== null && dias >= 3) out.push({ setor: "pos_vendas", nivel: dias >= 7 ? "alerta" : "atencao", texto: `${d.cliente}: chamado "${d.assunto ?? d.tipo ?? ""}" aberto há ${dias} dias.`, id: r.id });
      if (d.nps !== null && d.nps !== undefined && d.nps !== "" && num(d.nps) <= 6) out.push({ setor: "pos_vendas", nivel: "atencao", texto: `${d.cliente}: deu nota ${num(d.nps)}. Vale ligar.`, id: r.id });
    }
    if (r.setor === "suporte_rede" && on.has("suporte_rede") && r.tipo === "chamado" && (d.status === "Aberto" || d.status === "Em andamento")) {
      const dias = abertoHa(d.aberto_em);
      if (dias !== null && dias >= 1) out.push({ setor: "suporte_rede", nivel: dias >= 2 ? "alerta" : "atencao", texto: `${d.unidade}: "${d.assunto}" sem resposta há ${dias} dia(s).`, id: r.id });
    }
    if (r.setor === "engenharia" && on.has("engenharia") && d.etapa !== "Concluído") {
      const dias = diasAte(d.prazo, hoje);
      if (dias !== null && dias < 0) out.push({ setor: "engenharia", nivel: "alerta", texto: `${d.nome}: prazo passou há ${-dias} dia(s) (etapa ${d.etapa ?? "sem etapa"}).`, id: r.id });
      if (num(d.orcamento) > 0 && num(d.custo_real) > num(d.orcamento)) out.push({ setor: "engenharia", nivel: "atencao", texto: `${d.nome}: custo de ${brl(num(d.custo_real))}, acima do previsto (${brl(num(d.orcamento))}).`, id: r.id });
    }
    if (r.setor === "desenvolvimento" && on.has("desenvolvimento") && d.status !== "Pronto") {
      if (d.tipo === "Erro" && d.prioridade === "Alta") out.push({ setor: "desenvolvimento", nivel: "alerta", texto: `Erro de prioridade alta aberto: ${d.titulo}.`, id: r.id });
      const dias = diasAte(d.prazo, hoje);
      if (dias !== null && dias < 0) out.push({ setor: "desenvolvimento", nivel: "atencao", texto: `${d.titulo}: prazo passou há ${-dias} dia(s).`, id: r.id });
    }
    if (r.setor === "diretoria" && on.has("diretoria") && num(d.meta) > 0) {
      const dias = diasAte(d.prazo, hoje);
      const pct = num(d.realizado) / num(d.meta);
      if (dias !== null && dias <= 15 && pct < 0.8) out.push({ setor: "diretoria", nivel: dias < 0 ? "alerta" : "atencao", texto: `${d.nome}: ${Math.round(pct * 100)}% da meta${dias < 0 ? ", prazo vencido" : ` e o prazo acaba em ${dias} dia(s)`}.`, id: r.id });
    }
  }
  return out;
}

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function mediana(v: number[]): number {
  const s = v.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!s.length) return 0;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
