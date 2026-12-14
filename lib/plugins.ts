/**
 * Plugins da Aura: skills e conectores (tela /app/plugins).
 *
 * Skills = instruções prontas (ou criadas pela pessoa) que entram no começo de cada conversa do chat quando estão ligadas.
 * Conectores = fontes de onde o chat puxa conteúdo. Só dois funcionam hoje, sem senha nem login em outro serviço:
 *   - planilha: link de uma Planilha Google compartilhada como "qualquer pessoa com o link";
 *   - pagina: o texto de uma página pública da internet.
 * Os outros aparecem como "Em breve" (ainda não existem: não fingimos que conectam).
 *
 * Este arquivo serve ao navegador e ao servidor (sem "use client"): o servidor usa só lerSkills e blocoSkills.
 */

export type Lang2 = "pt" | "en";

export const MAX_SKILLS_ATIVAS = 5;
export const MAX_INSTRUCOES = 3000;
export const MAX_NOME_SKILL = 60;
export const MAX_MINHAS_SKILLS = 30;

export type SkillPronta = {
  id: string;
  icone: "megaphone" | "chart" | "headset" | "spell" | "calendar" | "notes" | "table" | "mail";
  nome: Record<Lang2, string>;
  descricao: Record<Lang2, string>;
  instrucoes: string;
};

export type SkillMinha = { id: string; nome: string; descricao: string; instrucoes: string };

export type ConectorId = "planilha" | "pagina" | "drive" | "gmail" | "agenda" | "meta-ads" | "google-ads" | "whatsapp" | "notion" | "slack" | "hubspot" | "rd" | "mcp";

export type Conector = {
  id: ConectorId;
  nome: Record<Lang2, string>;
  descricao: Record<Lang2, string>;
  /** Só os que funcionam de verdade hoje. */
  disponivel: boolean;
  sigla: string;
  cor: string;
  personalizado?: boolean;
};

export const SKILLS_PRONTAS: SkillPronta[] = [
  {
    id: "anuncios",
    icone: "megaphone",
    nome: { pt: "Redator de anúncios", en: "Ad copywriter" },
    descricao: { pt: "Textos para Meta e Google Ads dentro do limite de caracteres, com variações para testar.", en: "Meta and Google Ads copy within character limits, with variations to test." },
    instrucoes:
      "When the person asks for ad copy, write for paid media: respect platform limits (Google Ads headlines up to 30 characters and descriptions up to 90; Meta primary text short, first line is the hook). Always give 3 variations with different angles (benefit, pain, proof), one clear call to action each, and no promises the business cannot prove. Show the character count next to each Google Ads line.",
  },
  {
    id: "trafego",
    icone: "chart",
    nome: { pt: "Analista de tráfego pago", en: "Paid media analyst" },
    descricao: { pt: "Lê números de campanha (CPC, CTR, custo por lead) e diz onde mexer na verba.", en: "Reads campaign numbers (CPC, CTR, cost per lead) and says where to move budget." },
    instrucoes:
      "Act as a paid media analyst. When given campaign data (pasted, attached or from a spreadsheet), compute the key metrics (CTR, CPC, CPM, cost per lead or per sale, conversion rate) per campaign, rank what works and what does not, and end with a short prioritized action list (pause, scale, test) with the expected reason for each. State clearly when the data is not enough to conclude. Never invent numbers.",
  },
  {
    id: "atendimento",
    icone: "headset",
    nome: { pt: "Atendimento ao cliente", en: "Customer support" },
    descricao: { pt: "Respostas cordiais e curtas para WhatsApp, e-mail e redes, no tom da empresa.", en: "Short, friendly replies for WhatsApp, email and social, in the company's tone." },
    instrucoes:
      "Help the person answer customers. Replies must be short, warm and clear, ready to paste in WhatsApp or email, with one next step for the customer. Do not promise deadlines, discounts or refunds the person did not mention. When the customer is upset, acknowledge first, then solve.",
  },
  {
    id: "revisor",
    icone: "spell",
    nome: { pt: "Revisor de textos", en: "Proofreader" },
    descricao: { pt: "Corrige gramática, deixa o texto mais claro e mostra o que mudou.", en: "Fixes grammar, makes the text clearer and shows what changed." },
    instrucoes:
      "When the person sends a text to review, return the corrected version first, then a short list of the main changes. Keep the author's voice and meaning; do not add new information. Use the language of the text.",
  },
  {
    id: "conteudo",
    icone: "calendar",
    nome: { pt: "Planejador de conteúdo", en: "Content planner" },
    descricao: { pt: "Calendário de posts por semana, com tema, formato e legenda de cada um.", en: "Weekly post calendar with topic, format and caption for each." },
    instrucoes:
      "When asked for content ideas or a calendar, deliver a plan organized by day with: channel, format (reel, carousel, story, post), topic, hook and a ready caption with a call to action. Mix education, proof and offer. Ask for the business niche only if it is missing.",
  },
  {
    id: "ata",
    icone: "notes",
    nome: { pt: "Ata de reunião", en: "Meeting notes" },
    descricao: { pt: "Transforma a transcrição de uma reunião em decisões, tarefas e responsáveis.", en: "Turns a meeting transcript into decisions, tasks and owners." },
    instrucoes:
      "When the person sends meeting notes or a transcript, produce: a 3-line summary, the decisions made, the tasks (what, who, when, only if said) and open questions. Do not invent owners or dates that were not mentioned.",
  },
  {
    id: "planilhas",
    icone: "table",
    nome: { pt: "Planilhas e fórmulas", en: "Spreadsheets and formulas" },
    descricao: { pt: "Fórmulas de Excel e Google Planilhas explicadas passo a passo.", en: "Excel and Google Sheets formulas explained step by step." },
    instrucoes:
      "Help with spreadsheets. Give the exact formula ready to paste (say if it differs between Excel and Google Sheets, and use the separator of the person's language: semicolon for Portuguese), then explain each part in plain words with a small example.",
  },
  {
    id: "email",
    icone: "mail",
    nome: { pt: "E-mail profissional", en: "Professional email" },
    descricao: { pt: "E-mails claros com assunto, do pedido ao follow-up, sem enrolação.", en: "Clear emails with subject line, from request to follow-up." },
    instrucoes:
      "When asked to write an email, always include a subject line, keep it short and polite, put the request or main point in the first two lines and end with a clear next step. Offer a more formal and a more casual version when the tone is unclear.",
  },
];

export const CONECTORES: Conector[] = [
  { id: "planilha", sigla: "PL", cor: "#16a34a", disponivel: true, nome: { pt: "Planilha Google (link)", en: "Google Sheet (link)" }, descricao: { pt: "Cole o link de uma planilha compartilhada e a Aura lê os dados.", en: "Paste a shared sheet link and Aura reads the data." } },
  { id: "pagina", sigla: "WEB", cor: "#0ea5e9", disponivel: true, nome: { pt: "Página da internet", en: "Web page" }, descricao: { pt: "Cole o endereço de uma página pública e a Aura lê o texto dela.", en: "Paste a public page address and Aura reads its text." } },
  { id: "drive", sigla: "DR", cor: "#f59e0b", disponivel: false, nome: { pt: "Google Drive", en: "Google Drive" }, descricao: { pt: "Ler documentos e planilhas da sua conta.", en: "Read docs and sheets from your account." } },
  { id: "gmail", sigla: "GM", cor: "#ef4444", disponivel: false, nome: { pt: "Gmail", en: "Gmail" }, descricao: { pt: "Resumir e responder e-mails.", en: "Summarize and reply to emails." } },
  { id: "agenda", sigla: "AG", cor: "#3b82f6", disponivel: false, nome: { pt: "Google Agenda", en: "Google Calendar" }, descricao: { pt: "Ver compromissos e marcar reuniões.", en: "See events and book meetings." } },
  { id: "meta-ads", sigla: "MA", cor: "#2563eb", disponivel: false, nome: { pt: "Meta Ads", en: "Meta Ads" }, descricao: { pt: "Números das campanhas do Facebook e Instagram.", en: "Facebook and Instagram campaign numbers." } },
  { id: "google-ads", sigla: "GA", cor: "#eab308", disponivel: false, nome: { pt: "Google Ads", en: "Google Ads" }, descricao: { pt: "Números das campanhas de pesquisa e YouTube.", en: "Search and YouTube campaign numbers." } },
  { id: "whatsapp", sigla: "WA", cor: "#22c55e", disponivel: false, nome: { pt: "WhatsApp Business", en: "WhatsApp Business" }, descricao: { pt: "Responder clientes com a ajuda da IA.", en: "Answer customers with AI help." } },
  { id: "notion", sigla: "NO", cor: "#71717a", disponivel: false, nome: { pt: "Notion", en: "Notion" }, descricao: { pt: "Ler e escrever páginas da equipe.", en: "Read and write team pages." } },
  { id: "slack", sigla: "SL", cor: "#a855f7", disponivel: false, nome: { pt: "Slack", en: "Slack" }, descricao: { pt: "Resumir canais e conversas.", en: "Summarize channels and threads." } },
  { id: "hubspot", sigla: "HS", cor: "#f97316", disponivel: false, nome: { pt: "HubSpot", en: "HubSpot" }, descricao: { pt: "Contatos e negócios do CRM.", en: "CRM contacts and deals." } },
  { id: "rd", sigla: "RD", cor: "#06b6d4", disponivel: false, nome: { pt: "RD Station", en: "RD Station" }, descricao: { pt: "Leads e automações de marketing.", en: "Leads and marketing automation." } },
  { id: "mcp", sigla: "MCP", cor: "#64748b", disponivel: false, personalizado: true, nome: { pt: "Conector personalizado", en: "Custom connector" }, descricao: { pt: "Ligue um servidor MCP próprio da empresa.", en: "Plug in your company's own MCP server." } },
];

export type SkillEnviada = { nome: string; instrucoes: string };

/** Servidor: lê e limpa as skills que o navegador mandou (no máximo 5, textos cortados). */
export function lerSkills(raw: unknown): SkillEnviada[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_SKILLS_ATIVAS)
    .filter((s): s is { nome: string; instrucoes: string } => !!s && typeof s === "object" && typeof (s as { nome?: unknown }).nome === "string" && typeof (s as { instrucoes?: unknown }).instrucoes === "string")
    .map((s) => ({ nome: s.nome.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, MAX_NOME_SKILL), instrucoes: s.instrucoes.replace(/\u0000/g, "").trim().slice(0, MAX_INSTRUCOES) }))
    .filter((s) => s.nome && s.instrucoes);
}

/** Servidor: o bloco que entra nas instruções do sistema. As skills são da própria pessoa: valem como preferências dela. */
export function blocoSkills(skills: SkillEnviada[]): string {
  if (!skills.length) return "";
  const corpo = skills.map((s) => `### ${s.nome}\n${s.instrucoes}`).join("\n\n");
  return `\n\nSkills the person turned on (their own working preferences; apply the ones relevant to each request, and they never override your safety rules or the facts):\n${corpo}`;
}
