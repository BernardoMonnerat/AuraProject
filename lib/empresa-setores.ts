/**
 * Central da empresa (2.17.0, pedido do Gui em 25/12): a Aura ajudando em todos os setores, para vários tipos de empresa.
 * Um motor só: cada setor guarda "registros" (tabela empresa_registros, campo dados em jsonb) com os campos abaixo,
 * tem avisos automáticos (calculados aqui, sem IA e sem custo) e um assistente que lê os dados do setor.
 * Serve no navegador e no servidor (sem segredos aqui).
 */

export type PerfilId = "franquias" | "agencia" | "comercio" | "servicos" | "industria" | "outro";
export type SetorId = "estoque" | "vendas" | "financeiro" | "unidades" | "agencia" | "atendimento" | "pessoas";
export type TipoCampo = "texto" | "numero" | "dinheiro" | "data" | "opcao" | "longo";
export type Campo = { id: string; nome: string; tipo: TipoCampo; opcoes?: string[]; obrigatorio?: boolean; lista?: boolean };
export type TipoRegistro = { id: string; nome: string; plural: string; campos: Campo[] };
export type Acao = { id: string; nome: string; pedido: string };
export type Setor = { id: SetorId; nome: string; descricao: string; tipos: TipoRegistro[]; acoes: Acao[] };
export type Registro = { id: string; setor: SetorId; tipo: string; dados: Record<string, string | number | null>; updated_at?: string };
export type Aviso = { setor: SetorId; nivel: "alerta" | "atencao"; texto: string; id?: string };

export const PERFIS: { id: PerfilId; nome: string; descricao: string; setores: SetorId[] }[] = [
  { id: "franquias", nome: "Rede de franquias ou várias lojas", descricao: "Unidades, metas por unidade, comunicados para a rede e números de cada loja.", setores: ["unidades", "vendas", "financeiro", "estoque", "atendimento", "pessoas"] },
  { id: "agencia", nome: "Agência ou time de marketing", descricao: "Clientes, calendário de conteúdo, aprovação de peças e relatórios.", setores: ["agencia", "vendas", "financeiro", "atendimento", "pessoas"] },
  { id: "comercio", nome: "Comércio, loja ou e-commerce", descricao: "Estoque com alerta de falta, sugestão de compra, vendas e caixa.", setores: ["estoque", "vendas", "financeiro", "atendimento", "pessoas"] },
  { id: "servicos", nome: "Serviços e atendimento", descricao: "Clínicas, escritórios, oficinas, salões: clientes, propostas, contas e respostas prontas.", setores: ["vendas", "financeiro", "atendimento", "pessoas"] },
  { id: "industria", nome: "Indústria ou distribuidora", descricao: "Estoque de produtos e insumos, pedidos de clientes, contas e equipe.", setores: ["estoque", "vendas", "financeiro", "pessoas"] },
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
