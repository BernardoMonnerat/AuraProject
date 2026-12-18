/**
 * Conexões da Aura com serviços de fora (Brevo, Notion, Canva...): a IA do chat consulta e, com o OK da pessoa, age.
 * Serve ao navegador e ao servidor (sem segredos aqui).
 *
 * Tipos:
 *  - "oauth": servidor MCP oficial do serviço com login próprio e cadastro automático do app (sem o dono da Aura
 *    precisar criar um app em cada serviço). Conferido em 17/12/2026: cada endereço respondeu 401 com os dados de login
 *    e o servidor de login aceita cadastro automático (registration_endpoint).
 *  - "chave": a pessoa cola a chave de API do serviço (Brevo não tem servidor MCP próprio).
 *  - "personalizado": qualquer servidor MCP que a pessoa informar (com login automático ou chave).
 *  - "app": precisa que o dono da Aura cadastre um app no serviço antes (ainda não feito): aparece como "Em breve".
 */
export type TipoConexao = "oauth" | "chave" | "personalizado" | "app";
export type ServicoConexao = {
  id: string;
  nome: string;
  sigla: string;
  cor: string;
  tipo: TipoConexao;
  /** Endereço do servidor MCP (oauth). */
  url?: string;
  descricao: { pt: string; en: string };
  /** Onde a pessoa pega a chave (tipo "chave"). */
  ondeChave?: string;
};

export const SERVICOS: ServicoConexao[] = [
  { id: "brevo", nome: "Brevo", sigla: "BR", cor: "#0b996e", tipo: "chave", ondeChave: "https://app.brevo.com/settings/keys/api", descricao: { pt: "Contatos, listas e campanhas de e-mail: a Aura consulta resultados e monta rascunhos.", en: "Contacts, lists and email campaigns: Aura checks results and drafts campaigns." } },
  { id: "notion", nome: "Notion", sigla: "NO", cor: "#111827", tipo: "oauth", url: "https://mcp.notion.com/mcp", descricao: { pt: "Ler, buscar e escrever páginas e bancos de dados da equipe.", en: "Read, search and write team pages and databases." } },
  { id: "canva", nome: "Canva", sigla: "CA", cor: "#7c3aed", tipo: "oauth", url: "https://mcp.canva.com/mcp", descricao: { pt: "Achar e criar designs na sua conta do Canva.", en: "Find and create designs in your Canva account." } },
  { id: "monday", nome: "monday.com", sigla: "MO", cor: "#f43f5e", tipo: "oauth", url: "https://mcp.monday.com/mcp", descricao: { pt: "Quadros, tarefas e prazos da equipe.", en: "Team boards, tasks and deadlines." } },
  { id: "clickup", nome: "ClickUp", sigla: "CU", cor: "#7b68ee", tipo: "oauth", url: "https://mcp.clickup.com/mcp", descricao: { pt: "Tarefas, listas e documentos do ClickUp.", en: "ClickUp tasks, lists and docs." } },
  { id: "airtable", nome: "Airtable", sigla: "AT", cor: "#f59e0b", tipo: "oauth", url: "https://mcp.airtable.com/mcp", descricao: { pt: "Ler e atualizar bases e tabelas.", en: "Read and update bases and tables." } },
  { id: "miro", nome: "Miro", sigla: "MI", cor: "#eab308", tipo: "oauth", url: "https://mcp.miro.com/", descricao: { pt: "Quadros de ideias, notas e diagramas.", en: "Idea boards, notes and diagrams." } },
  { id: "intercom", nome: "Intercom", sigla: "IN", cor: "#0ea5e9", tipo: "oauth", url: "https://mcp.intercom.com/mcp", descricao: { pt: "Conversas e contatos do atendimento.", en: "Support conversations and contacts." } },
  { id: "make", nome: "Make", sigla: "MK", cor: "#9333ea", tipo: "oauth", url: "https://mcp.make.com", descricao: { pt: "Rodar e acompanhar suas automações.", en: "Run and check your automations." } },
  { id: "linear", nome: "Linear", sigla: "LI", cor: "#5e6ad2", tipo: "oauth", url: "https://mcp.linear.app/mcp", descricao: { pt: "Projetos e tarefas de desenvolvimento.", en: "Projects and development issues." } },
  { id: "webflow", nome: "Webflow", sigla: "WF", cor: "#4353ff", tipo: "oauth", url: "https://mcp.webflow.com/mcp", descricao: { pt: "Páginas e conteúdo do seu site no Webflow.", en: "Pages and content of your Webflow site." } },
  { id: "wix", nome: "Wix", sigla: "WX", cor: "#0c6efc", tipo: "oauth", url: "https://mcp.wix.com/mcp", descricao: { pt: "Site, loja e agendamentos do Wix.", en: "Wix site, store and bookings." } },
  { id: "figma", nome: "Figma", sigla: "FI", cor: "#f24e1e", tipo: "oauth", url: "https://mcp.figma.com/mcp", descricao: { pt: "Ler arquivos e telas de design.", en: "Read design files and screens." } },
  { id: "vercel", nome: "Vercel", sigla: "VE", cor: "#111111", tipo: "oauth", url: "https://mcp.vercel.com", descricao: { pt: "Projetos, publicações e erros de sites.", en: "Projects, deployments and site errors." } },
  { id: "supabase", nome: "Supabase", sigla: "SB", cor: "#3ecf8e", tipo: "oauth", url: "https://mcp.supabase.com/mcp", descricao: { pt: "Bancos de dados dos seus projetos.", en: "Your projects' databases." } },
  { id: "personalizado", nome: "Conector personalizado (MCP)", sigla: "MCP", cor: "#64748b", tipo: "personalizado", descricao: { pt: "Ligue qualquer servidor MCP pelo endereço (com login ou chave).", en: "Plug in any MCP server by its address (with login or key)." } },
  { id: "hubspot", nome: "HubSpot", sigla: "HS", cor: "#f97316", tipo: "app", descricao: { pt: "Contatos e negócios do CRM.", en: "CRM contacts and deals." } },
  { id: "slack", nome: "Slack", sigla: "SL", cor: "#a855f7", tipo: "app", descricao: { pt: "Resumir canais e conversas.", en: "Summarize channels and threads." } },
  { id: "asana", nome: "Asana", sigla: "AS", cor: "#f06a6a", tipo: "app", descricao: { pt: "Tarefas e projetos.", en: "Tasks and projects." } },
  { id: "google", nome: "Gmail, Drive e Agenda", sigla: "GO", cor: "#ea4335", tipo: "app", descricao: { pt: "E-mails, arquivos e compromissos do Google.", en: "Google email, files and events." } },
  { id: "meta-ads", nome: "Meta Ads", sigla: "MA", cor: "#2563eb", tipo: "app", descricao: { pt: "Números das campanhas do Facebook e Instagram.", en: "Facebook and Instagram campaign numbers." } },
];

export const servicoPorId = (id: string) => SERVICOS.find((s) => s.id === id);

/** O que o navegador recebe de cada conexão (nunca o segredo). */
export type ConexaoPublica = { id: string; servico: string; nome: string; url: string | null; estado: "ok" | "pendente" | "erro"; criado: string };

export const MAX_CONEXOES = 20;
/** Quantas conexões podem estar ligadas numa mensagem do chat (cada uma acrescenta ferramentas para a IA). */
export const MAX_CONEXOES_ATIVAS = 4;
