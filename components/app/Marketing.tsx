"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BarChart3, Calculator, CalendarRange, ClipboardList, FileSpreadsheet, LineChart, ListChecks, Megaphone, PenLine, Search, Target, TrendingUp, Wallet } from "lucide-react";
import { useIdioma } from "./Idioma";
import { cn } from "@/lib/utils";

/**
 * Marketing e tráfego pago: calculadora de métricas (roda no navegador, sem gastar cota) e modelos prontos que abrem
 * o chat já com o pedido escrito. Para analisar campanhas, a pessoa anexa a planilha exportada do Meta Ads ou do
 * Google Ads no chat (o chat já lê Excel e CSV).
 */
type Modelo = { icone: typeof BarChart3; titulo: string; texto: string; pedido: string };

const TXT = {
  pt: {
    titulo: "Marketing e tráfego pago",
    sub: "Calcule as métricas das campanhas, planeje a verba e peça para a Aura analisar, escrever e organizar o trabalho do time.",
    calcTitulo: "Calculadora de campanhas",
    calcSub: "Preencha o que tiver. Os números ficam só no seu navegador.",
    campos: { verba: "Investimento (R$)", impressoes: "Impressões", cliques: "Cliques", leads: "Leads", vendas: "Vendas", faturamento: "Faturamento (R$)" },
    metricas: { cpm: "CPM (custo por mil impressões)", ctr: "CTR (taxa de cliques)", cpc: "CPC (custo por clique)", conversao: "Conversão de clique em lead", cpl: "CPL (custo por lead)", leadVenda: "Conversão de lead em venda", cpa: "Custo por venda", roas: "ROAS (retorno sobre o investimento em mídia)", lucroMidia: "Faturamento menos investimento" },
    analisar: "Pedir para a Aura analisar estes números",
    projTitulo: "Quanto investir para bater a meta?",
    projMeta: "Meta de leads no mês",
    projCpl: "Custo por lead esperado (R$)",
    projTaxa: "Leads que viram venda (%)",
    projTicket: "Valor médio da venda (R$)",
    projVerba: "Investimento necessário",
    projDia: "Por dia (30 dias)",
    projVendas: "Vendas esperadas",
    projFat: "Faturamento esperado",
    modelosTitulo: "Pedidos prontos para o time",
    modelosSub: "Clique e a conversa abre com o pedido escrito. Ajuste o que quiser antes de enviar.",
    grupos: { trafego: "Tráfego pago", marketing: "Marketing e conteúdo", gestao: "Gestão e tarefas" },
    anexo: "Anexe a planilha no chat",
    tarefas: "Abrir o quadro de tarefas",
  },
  en: {
    titulo: "Marketing and paid ads",
    sub: "Calculate campaign metrics, plan the budget and have Aura analyze, write and organize your team's work.",
    calcTitulo: "Campaign calculator",
    calcSub: "Fill in what you have. The numbers stay in your browser.",
    campos: { verba: "Spend (R$)", impressoes: "Impressions", cliques: "Clicks", leads: "Leads", vendas: "Sales", faturamento: "Revenue (R$)" },
    metricas: { cpm: "CPM (cost per thousand impressions)", ctr: "CTR (click-through rate)", cpc: "CPC (cost per click)", conversao: "Click to lead conversion", cpl: "CPL (cost per lead)", leadVenda: "Lead to sale conversion", cpa: "Cost per sale", roas: "ROAS (return on ad spend)", lucroMidia: "Revenue minus spend" },
    analisar: "Ask Aura to analyze these numbers",
    projTitulo: "How much to spend to hit the goal?",
    projMeta: "Lead goal for the month",
    projCpl: "Expected cost per lead (R$)",
    projTaxa: "Leads that become sales (%)",
    projTicket: "Average sale value (R$)",
    projVerba: "Budget needed",
    projDia: "Per day (30 days)",
    projVendas: "Expected sales",
    projFat: "Expected revenue",
    modelosTitulo: "Ready-made requests for the team",
    modelosSub: "Click and the chat opens with the request written. Adjust anything before sending.",
    grupos: { trafego: "Paid ads", marketing: "Marketing and content", gestao: "Management and tasks" },
    anexo: "Attach the spreadsheet in the chat",
    tarefas: "Open the task board",
  },
};

const MODELOS: Record<"pt" | "en", Record<"trafego" | "marketing" | "gestao", Modelo[]>> = {
  pt: {
    trafego: [
      { icone: FileSpreadsheet, titulo: "Analisar relatório do Meta Ads ou Google Ads", texto: "Anexe a planilha exportada e receba o diagnóstico por campanha.", pedido: "Vou anexar a planilha exportada do meu gerenciador de anúncios. Analise campanha por campanha: investimento, CPL, CTR, CPC e frequência. Diga quais campanhas estão boas, quais estão ruins e por quê, e monte um plano de ação priorizado (pausar, escalar, trocar criativo, ajustar público), com os números que justificam cada decisão." },
      { icone: Wallet, titulo: "Distribuir a verba do mês", texto: "Plano de investimento por canal e por semana.", pedido: "Monte a distribuição da minha verba de tráfego pago do mês. Verba total: R$ [valor]. Produto: [produto]. Cidade/região: [região]. Objetivo: [leads, vendas ou mensagens]. Divida entre Meta Ads e Google Ads, por tipo de campanha e por semana, explique o motivo de cada parte e diga quais métricas acompanhar para remanejar no meio do mês." },
      { icone: Target, titulo: "Estruturar uma campanha nova", texto: "Campanhas, conjuntos, públicos e anúncios.", pedido: "Estruture uma campanha de [Meta Ads ou Google Ads] para [produto/serviço] em [região], com objetivo de [objetivo] e verba de R$ [valor] por dia. Quero: estrutura de campanhas e conjuntos, públicos (interesses, semelhantes e remarketing), quantidade de anúncios por conjunto, orçamento de cada parte, nomes padronizados e o que testar primeiro." },
      { icone: TrendingUp, titulo: "Descobrir por que o custo por lead subiu", texto: "Diagnóstico passo a passo com o que checar.", pedido: "Meu custo por lead subiu de R$ [antes] para R$ [agora] em [período], na campanha [nome]. Me ajude a descobrir a causa: liste as hipóteses em ordem de probabilidade (criativo cansado, público saturado, leilão, página, formulário, rastreamento), o que conferir no gerenciador para confirmar cada uma e o que fazer em cada caso." },
      { icone: Megaphone, titulo: "Criar variações de anúncio para teste", texto: "Textos e ganchos para teste A/B.", pedido: "Crie 6 variações de anúncio para [produto/serviço], voltado para [público]. Para cada uma: gancho dos 3 primeiros segundos (se for vídeo), texto principal curto, título e chamada para ação. Use ângulos diferentes (economia, dor, prova, urgência real, curiosidade, comparação) e diga qual eu testaria primeiro e por quê." },
    ],
    marketing: [
      { icone: CalendarRange, titulo: "Calendário de conteúdo do mês", texto: "Posts por rede, com tema, formato e legenda.", pedido: "Monte o calendário de conteúdo de [mês] para [empresa], que vende [produto/serviço] para [público]. Redes: [Instagram, LinkedIn, TikTok...]. Quero 3 posts por semana por rede, com data, tema, formato (carrossel, vídeo curto, foto), gancho e legenda pronta. Inclua datas comemorativas que façam sentido para o negócio." },
      { icone: Search, titulo: "Pesquisar concorrentes", texto: "Ligue a busca na internet antes de enviar.", pedido: "Pesquise na internet os principais concorrentes de [empresa] em [região], no mercado de [segmento]. Para cada um: oferta, preço (se aparecer), canais que usa, mensagens dos anúncios e pontos fracos. No fim, diga onde a gente pode se diferenciar, com fontes." },
      { icone: PenLine, titulo: "Sequência de e-mails de nutrição", texto: "E-mails para quem pediu orçamento e sumiu.", pedido: "Escreva uma sequência de 5 e-mails para leads que pediram orçamento de [produto/serviço] e não responderam. Um e-mail a cada 3 dias. Para cada um: assunto, pré-cabeçalho, texto curto e uma chamada para ação. Tom: [tom de voz]. Sem prometer prazos ou descontos que não temos." },
      { icone: LineChart, titulo: "Relatório mensal para a diretoria", texto: "Resumo claro dos resultados do marketing.", pedido: "Vou colar os números do mês de marketing (investimento, leads, vendas, custo por lead, por canal). Escreva um relatório de uma página para a diretoria: resumo em 3 frases, o que melhorou, o que piorou e por quê, e 3 decisões recomendadas para o próximo mês. Números: [cole aqui]." },
    ],
    gestao: [
      { icone: ClipboardList, titulo: "Transformar a reunião em plano de ação", texto: "Cole a ata e receba tarefas com responsável e prazo.", pedido: "Vou colar as anotações da reunião. Transforme em um plano de ação: lista de tarefas com responsável, prazo e prioridade, decisões tomadas e pendências sem dono. Anotações: [cole aqui]." },
      { icone: BarChart3, titulo: "Metas e indicadores do time", texto: "OKRs simples para o próximo trimestre.", pedido: "Defina metas para o time de marketing de [empresa] no próximo trimestre. Situação atual: [leads/mês, vendas/mês, verba]. Quero 3 objetivos, cada um com 2 a 3 resultados-chave mensuráveis, quem acompanha e com que frequência revisar." },
    ],
  },
  en: {
    trafego: [
      { icone: FileSpreadsheet, titulo: "Analyze a Meta Ads or Google Ads report", texto: "Attach the exported spreadsheet and get a per-campaign diagnosis.", pedido: "I'll attach the spreadsheet exported from my ads manager. Analyze each campaign: spend, CPL, CTR, CPC and frequency. Tell me which campaigns are doing well, which aren't and why, and build a prioritized action plan (pause, scale, swap creative, adjust audience) with the numbers behind each decision." },
      { icone: Wallet, titulo: "Split the monthly budget", texto: "Spend plan per channel and per week.", pedido: "Plan how to split my paid ads budget for the month. Total budget: R$ [amount]. Product: [product]. City/region: [region]. Goal: [leads, sales or messages]. Split it between Meta Ads and Google Ads, by campaign type and by week, explain each part and tell me which metrics to watch to rebalance mid-month." },
      { icone: Target, titulo: "Structure a new campaign", texto: "Campaigns, ad sets, audiences and ads.", pedido: "Structure a [Meta Ads or Google Ads] campaign for [product/service] in [region], with the goal of [goal] and a budget of R$ [amount] a day. I want: campaign and ad set structure, audiences (interests, lookalikes and retargeting), number of ads per set, budget for each part, naming convention and what to test first." },
      { icone: TrendingUp, titulo: "Find out why cost per lead went up", texto: "Step-by-step diagnosis with what to check.", pedido: "My cost per lead went from R$ [before] to R$ [now] in [period], on the campaign [name]. Help me find the cause: list hypotheses by likelihood (tired creative, saturated audience, auction, landing page, form, tracking), what to check in the ads manager to confirm each one, and what to do in each case." },
      { icone: Megaphone, titulo: "Write ad variations to test", texto: "Copy and hooks for A/B tests.", pedido: "Write 6 ad variations for [product/service], aimed at [audience]. For each: hook for the first 3 seconds (if video), short primary text, headline and call to action. Use different angles (savings, pain, proof, real urgency, curiosity, comparison) and tell me which one to test first and why." },
    ],
    marketing: [
      { icone: CalendarRange, titulo: "Monthly content calendar", texto: "Posts per network, with theme, format and caption.", pedido: "Build the [month] content calendar for [company], which sells [product/service] to [audience]. Networks: [Instagram, LinkedIn, TikTok...]. I want 3 posts a week per network, with date, theme, format (carousel, short video, photo), hook and ready caption. Include relevant dates for the business." },
      { icone: Search, titulo: "Research competitors", texto: "Turn on web search before sending.", pedido: "Search the web for the main competitors of [company] in [region], in the [segment] market. For each: offer, price (if shown), channels used, ad messages and weak points. At the end, tell me where we can stand out, with sources." },
      { icone: PenLine, titulo: "Nurture e-mail sequence", texto: "E-mails for leads who asked for a quote and went quiet.", pedido: "Write a 5-email sequence for leads who asked for a quote for [product/service] and didn't reply. One e-mail every 3 days. For each: subject, preheader, short body and one call to action. Tone: [tone of voice]. Don't promise deadlines or discounts we don't offer." },
      { icone: LineChart, titulo: "Monthly report for the board", texto: "A clear summary of marketing results.", pedido: "I'll paste the month's marketing numbers (spend, leads, sales, cost per lead, per channel). Write a one-page report for the board: 3-sentence summary, what improved, what got worse and why, and 3 recommended decisions for next month. Numbers: [paste here]." },
    ],
    gestao: [
      { icone: ClipboardList, titulo: "Turn the meeting into an action plan", texto: "Paste the notes and get tasks with owner and due date.", pedido: "I'll paste the meeting notes. Turn them into an action plan: task list with owner, due date and priority, decisions made and open items without an owner. Notes: [paste here]." },
      { icone: BarChart3, titulo: "Team goals and KPIs", texto: "Simple OKRs for next quarter.", pedido: "Set goals for the marketing team at [company] for next quarter. Current situation: [leads/month, sales/month, budget]. I want 3 objectives, each with 2 to 3 measurable key results, who tracks them and how often to review." },
    ],
  },
};

const num = (v: string) => {
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export default function Marketing() {
  const idioma = useIdioma();
  const en = idioma === "en";
  const t = TXT[en ? "en" : "pt"];
  const modelos = MODELOS[en ? "en" : "pt"];
  const loc = en ? "en-US" : "pt-BR";
  const reais = (v: number) => v.toLocaleString(loc, { style: "currency", currency: "BRL" });
  const pct = (v: number) => `${(v * 100).toLocaleString(loc, { maximumFractionDigits: 2 })}%`;
  const vezes = (v: number) => `${v.toLocaleString(loc, { maximumFractionDigits: 2 })}x`;

  const [c, setC] = useState({ verba: "", impressoes: "", cliques: "", leads: "", vendas: "", faturamento: "" });
  const [p, setP] = useState({ meta: "", cpl: "", taxa: "", ticket: "" });

  const metricas = useMemo(() => {
    const v = num(c.verba), im = num(c.impressoes), cl = num(c.cliques), le = num(c.leads), ve = num(c.vendas), fa = num(c.faturamento);
    const lista: [keyof typeof t.metricas, string | null][] = [
      ["cpm", v && im ? reais((v / im) * 1000) : null],
      ["ctr", cl && im ? pct(cl / im) : null],
      ["cpc", v && cl ? reais(v / cl) : null],
      ["conversao", le && cl ? pct(le / cl) : null],
      ["cpl", v && le ? reais(v / le) : null],
      ["leadVenda", ve && le ? pct(ve / le) : null],
      ["cpa", v && ve ? reais(v / ve) : null],
      ["roas", v && fa ? vezes(fa / v) : null],
      ["lucroMidia", v && fa ? reais(fa - v) : null],
    ];
    return lista.filter((x): x is [keyof typeof t.metricas, string] => !!x[1]);
  }, [c, t]);

  const proj = useMemo(() => {
    const meta = num(p.meta), cpl = num(p.cpl), taxa = num(p.taxa) / 100, ticket = num(p.ticket);
    if (!meta || !cpl) return null;
    const verba = meta * cpl;
    const vendas = taxa ? meta * taxa : 0;
    return { verba, dia: verba / 30, vendas, fat: vendas && ticket ? vendas * ticket : 0 };
  }, [p]);

  const pedidoAnalise = () => {
    const linhas = (Object.keys(c) as (keyof typeof c)[]).filter((k) => num(c[k])).map((k) => `${t.campos[k]}: ${c[k]}`);
    const calc = metricas.map(([k, v]) => `${t.metricas[k]}: ${v}`);
    return en
      ? `Here are my campaign numbers:\n${linhas.join("\n")}\n\nCalculated metrics:\n${calc.join("\n")}\n\nAnalyze them: are these results good for my market? Where is the bottleneck (ad, landing page, sales)? What should I do first to improve, and what should I avoid?`
      : `Estes são os números da minha campanha:\n${linhas.join("\n")}\n\nMétricas calculadas:\n${calc.join("\n")}\n\nAnalise: esses resultados estão bons para o meu mercado? Onde está o gargalo (anúncio, página, comercial)? O que devo fazer primeiro para melhorar e o que devo evitar?`;
  };

  const campo = "h-9 w-full rounded-lg border border-line bg-bg px-3 text-sm tabular-nums outline-none focus:border-primary";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
        <Megaphone size={22} className="text-primary" /> {t.titulo}
      </h1>
      <p className="mt-1 max-w-2xl text-sm text-muted">{t.sub}</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <section className="rounded-2xl border border-line bg-surface p-5" aria-labelledby="calc-titulo">
          <h2 id="calc-titulo" className="flex items-center gap-2 font-semibold">
            <Calculator size={16} className="text-primary" /> {t.calcTitulo}
          </h2>
          <p className="mt-1 text-xs text-muted">{t.calcSub}</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {(Object.keys(c) as (keyof typeof c)[]).map((k) => (
              <label key={k} className="text-xs text-muted">
                {t.campos[k]}
                <input inputMode="decimal" value={c[k]} onChange={(e) => setC({ ...c, [k]: e.target.value })} className={cn(campo, "mt-1")} />
              </label>
            ))}
          </div>
          {metricas.length > 0 && (
            <>
              <dl className="mt-4 grid gap-2 sm:grid-cols-2">
                {metricas.map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-primary/5 px-3 py-2">
                    <dt className="text-[11px] text-muted">{t.metricas[k]}</dt>
                    <dd className="text-lg font-semibold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
              <Link href={`/app?q=${encodeURIComponent(pedidoAnalise())}`} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white">
                <LineChart size={14} /> {t.analisar}
              </Link>
            </>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5" aria-labelledby="proj-titulo">
          <h2 id="proj-titulo" className="flex items-center gap-2 font-semibold">
            <Wallet size={16} className="text-primary" /> {t.projTitulo}
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(
              [
                ["meta", t.projMeta],
                ["cpl", t.projCpl],
                ["taxa", t.projTaxa],
                ["ticket", t.projTicket],
              ] as const
            ).map(([k, rotulo]) => (
              <label key={k} className="text-xs text-muted">
                {rotulo}
                <input inputMode="decimal" value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })} className={cn(campo, "mt-1")} />
              </label>
            ))}
          </div>
          {proj && (
            <dl className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-primary/5 px-3 py-2">
                <dt className="text-[11px] text-muted">{t.projVerba}</dt>
                <dd className="text-lg font-semibold tabular-nums">{reais(proj.verba)}</dd>
              </div>
              <div className="rounded-lg bg-primary/5 px-3 py-2">
                <dt className="text-[11px] text-muted">{t.projDia}</dt>
                <dd className="text-lg font-semibold tabular-nums">{reais(proj.dia)}</dd>
              </div>
              {proj.vendas > 0 && (
                <div className="rounded-lg bg-primary/5 px-3 py-2">
                  <dt className="text-[11px] text-muted">{t.projVendas}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{proj.vendas.toLocaleString(loc, { maximumFractionDigits: 1 })}</dd>
                </div>
              )}
              {proj.fat > 0 && (
                <div className="rounded-lg bg-primary/5 px-3 py-2">
                  <dt className="text-[11px] text-muted">{t.projFat}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{reais(proj.fat)}</dd>
                </div>
              )}
            </dl>
          )}
        </section>
      </div>

      <section className="mt-8" aria-labelledby="modelos-mkt">
        <h2 id="modelos-mkt" className="text-lg font-semibold">
          {t.modelosTitulo}
        </h2>
        <p className="text-sm text-muted">{t.modelosSub}</p>
        {(Object.keys(modelos) as (keyof typeof modelos)[]).map((g) => (
          <div key={g} className="mt-5">
            <h3 className="text-xs font-medium uppercase tracking-[0.15em] text-muted">{t.grupos[g]}</h3>
            <ul className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {modelos[g].map((m) => (
                <li key={m.titulo}>
                  <Link href={`/app?q=${encodeURIComponent(m.pedido)}`} className="flex h-full flex-col rounded-xl border border-line bg-surface p-4 transition-colors hover:border-primary/50">
                    <m.icone size={18} className="text-primary" aria-hidden="true" />
                    <span className="mt-2 text-sm font-medium">{m.titulo}</span>
                    <span className="mt-1 text-xs text-muted">{m.texto}</span>
                  </Link>
                </li>
              ))}
              {g === "gestao" && (
                <li>
                  <Link href="/app/tarefas" className="flex h-full flex-col rounded-xl border border-dashed border-primary/40 bg-primary/5 p-4 transition-colors hover:border-primary">
                    <ListChecks size={18} className="text-primary" aria-hidden="true" />
                    <span className="mt-2 text-sm font-medium">{t.tarefas}</span>
                  </Link>
                </li>
              )}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
