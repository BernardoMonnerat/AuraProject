/**
 * Site pelo WhatsApp (como o Mago da Inner): a pessoa manda um áudio ou texto ("quero um site pra minha barbearia")
 * e recebe o link do site pronto; depois pede mudanças ("troca a cor pra verde") e "publicar" para pôr no ar.
 * O site fica no Aura Code da conta (dá para continuar no computador) e o vínculo guarda qual está sendo mexido.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { conferir } from "@/lib/atelier";
import { LIMITES_CODE, paginaInicial, type Arquivos } from "@/lib/code";
import { novaChave, slugDe } from "@/lib/code-servidor";
import { gerarSiteNoServidor } from "@/lib/code-gerar";
import { completar, extrairJson } from "@/lib/ia-simples";
import type { PlanoConta } from "@/lib/plano-conta";
import { siteUrl } from "@/lib/seo";
import { log } from "@/lib/log";

export type AcaoSite = "novo" | "mudar" | "publicar" | "conversa";

const sem = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Palavras que indicam pedido de site (só aí gasta a IA que decide). */
const PALAVRA_SITE = /\b(site|sites|landing|pagina|paginas|loja (virtual|online)|cardapio (digital|online)|portfolio|sistema|link na bio|website|webpage)\b/;
/** Logo depois de mexer num site, "troca a cor pra azul" já é sobre ele. */
const VERBO_MUDAR = /\b(muda|mude|mudar|troca|troque|trocar|altera|altere|coloca|coloque|colocar|poe|ponha|tira|tire|tirar|adiciona|adicione|acrescenta|aumenta|diminui|deixa|deixe|faz|faca|arruma|arrume|corrige|corrija|publica|publicar|publique)\b/;
const RECENTE_MS = 2 * 60 * 60_000;

export function talvezSite(texto: string, temSiteRecente: boolean) {
  const t = sem(texto);
  if (PALAVRA_SITE.test(t)) return true;
  if (temSiteRecente && (VERBO_MUDAR.test(t) || /^\s*(publicar|publica|no ar|publish)\s*[.!]*\s*$/.test(t))) return true;
  return false;
}

/** IA leve decide o que a pessoa quer. Pergunta sobre site ("quanto custa um site?") é conversa. */
export async function classificar(modelo: string, texto: string, temSite: boolean): Promise<{ acao: AcaoSite; custo: number }> {
  if (temSite && /^\s*(publicar|publica|publique|pode publicar|coloca no ar|por no ar|publish)\s*[.!]*\s*$/i.test(sem(texto))) return { acao: "publicar", custo: 0 };
  try {
    const r = await completar({
      modelo,
      mensagens: [
        {
          role: "system",
          content:
            'Classify a WhatsApp message sent to an AI assistant that can build websites. Reply ONLY with JSON {"acao":"novo"|"mudar"|"publicar"|"conversa"}. ' +
            '"novo": the person wants a NEW website, landing page, online menu, portfolio, store page or simple web system built now. ' +
            `"mudar": the person wants to change their current site${temSite ? " (they have one)" : " (they have NONE, so never answer mudar)"}. ` +
            '"publicar": they want to put the current site online / publish it. ' +
            '"conversa": anything else, including questions about websites, prices, how it works, or asking for text only.',
        },
        { role: "user", content: texto.slice(0, 2_000) },
      ],
      maxTokens: 30,
      temperatura: 0,
    });
    const j = extrairJson<{ acao?: string }>(r.texto);
    let acao = (["novo", "mudar", "publicar", "conversa"].includes(String(j?.acao)) ? j!.acao : "conversa") as AcaoSite;
    if (!temSite && (acao === "mudar" || acao === "publicar")) acao = "novo";
    return { acao, custo: r.custo };
  } catch {
    return { acao: "conversa", custo: 0 };
  }
}

type Vinculo = { code_projeto?: string | null; code_projeto_em?: string | null };
export const siteRecente = (v: Vinculo) => Boolean(v.code_projeto && v.code_projeto_em && Date.now() - Date.parse(v.code_projeto_em) < RECENTE_MS);

/** Nome do projeto: o <title> do site, senão o começo do pedido. */
function nomeDoSite(a: Arquivos, pedido: string) {
  const html = a[paginaInicial(a) ?? ""] ?? "";
  const titulo = html.match(/<title>([^<]{2,80})<\/title>/i)?.[1]?.split(/[|–—-]/)[0]?.trim();
  return (titulo || pedido.replace(/\s+/g, " ").slice(0, 40) || "Site do WhatsApp").slice(0, 80);
}

export async function atenderSite(p: {
  admin: SupabaseClient;
  userId: string;
  conta: PlanoConta;
  gastoMes: number;
  bloqueado: boolean;
  acao: Exclude<AcaoSite, "conversa">;
  pedido: string;
  projetoAtual: string | null;
  enviar: (texto: string) => Promise<unknown>;
}): Promise<string> {
  const { admin, userId, acao, enviar } = p;
  const app = siteUrl();

  // Site atual (só desta conta).
  let atual: { id: string; arquivos: Arquivos; chave: string; slug: string | null; nome: string } | null = null;
  if (p.projetoAtual) {
    const { data } = await admin.from("code_projetos").select("id, arquivos, chave, slug, nome").eq("id", p.projetoAtual).eq("user_id", userId).maybeSingle();
    if (data) atual = { ...(data as { id: string; chave: string; slug: string | null; nome: string }), arquivos: (data.arquivos ?? {}) as Arquivos };
  }

  if (acao === "publicar") {
    if (!atual) return "Ainda não tem site por aqui. Me mande um áudio contando do seu negócio que eu crio um agora.";
    if (!paginaInicial(atual.arquivos)) return "Esse site ainda está vazio. Me diga o que ele precisa ter.";
    const graves = conferir(atual.arquivos).filter((x) => x.grave && x.codigo !== "dados_abertos" && x.codigo !== "formulario");
    if (graves.length) return `Antes de pôr no ar, o site precisa de um ajuste que é melhor fazer na tela: ${app}/app/code?projeto=${atual.id}`;
    const agora = new Date().toISOString();
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const slug = atual.slug ?? slugDe(atual.nome);
      const { error } = await admin.from("code_projetos").update({ slug, publicado: atual.arquivos, publicado_em: agora }).eq("id", atual.id).eq("user_id", userId);
      if (!error) {
        await admin.from("whatsapp_vinculos").update({ code_projeto_em: agora }).eq("user_id", userId);
        return `🚀 Seu site está no ar:\n${app}/s/${slug}/\n\nPode mandar esse link para os clientes. Se mudar algo depois, responda *publicar* de novo para atualizar.`;
      }
      if (error.code !== "23505" || atual.slug) break;
    }
    return "Não consegui publicar agora. Tente de novo em alguns minutos.";
  }

  if (acao === "mudar" && !atual) return atenderSite({ ...p, acao: "novo" });
  if (acao === "novo") {
    const { count } = await admin.from("code_projetos").select("id", { count: "exact", head: true }).eq("user_id", userId);
    const max = p.conta.id === "free" ? LIMITES_CODE.projetosGratis : LIMITES_CODE.projetosPagos;
    if ((count ?? 0) >= max) return `Você já tem ${max} sites, o máximo do seu plano. Apague um em ${app}/app/code ou veja os planos em ${app}/precos.`;
  }

  await enviar(acao === "novo" ? "🎨 Bora! Estou criando o seu site agora. Leva de 1 a 3 minutos, já te mando o link aqui." : "✏️ Certo, mexendo no site. Já te mando o link.");
  const feito = await gerarSiteNoServidor({
    admin, userId, conta: p.conta, gastoMes: p.gastoMes, bloqueado: p.bloqueado,
    pedido: p.pedido, arquivos: acao === "mudar" && atual ? atual.arquivos : {},
  });
  if (!feito.ok) {
    if (feito.erro === "creditos_poucos") return `Seu limite do plano acabou e não há créditos do Aura Code suficientes. Compre créditos em ${app}/app/code?creditos=abrir ou veja os planos em ${app}/precos.`;
    if (feito.erro === "nada") return "Não entendi o que mudar no site. Pode dizer de outro jeito? Por exemplo: \"troca a cor do topo para verde\".";
    return "Tive um problema para fazer o site agora. Tente de novo em alguns minutos.";
  }

  const agora = new Date().toISOString();
  let projeto = atual;
  if (acao === "mudar" && atual) {
    // Guarda a versão anterior (dá para voltar no computador) e salva a nova.
    await admin.from("code_versoes").insert({ projeto_id: atual.id, titulo: `Antes de: ${p.pedido.replace(/\s+/g, " ").slice(0, 120)}`, arquivos: atual.arquivos });
    const { error } = await admin.from("code_projetos").update({ arquivos: feito.arquivos, updated_at: agora }).eq("id", atual.id).eq("user_id", userId);
    if (error) {
      log.warn("whatsapp_site_salvar_falhou", { err: error });
      return "Fiz a mudança, mas não consegui salvar. Tente de novo em alguns minutos.";
    }
  } else {
    const { data, error } = await admin
      .from("code_projetos")
      .insert({ user_id: userId, nome: nomeDoSite(feito.arquivos, p.pedido), arquivos: feito.arquivos, chave: novaChave() })
      .select("id, chave, slug, nome")
      .single();
    if (error || !data) {
      log.warn("whatsapp_site_criar_falhou", { err: error });
      return "Fiz o site, mas não consegui salvar. Tente de novo em alguns minutos.";
    }
    projeto = { ...(data as { id: string; chave: string; slug: string | null; nome: string }), arquivos: feito.arquivos };
  }
  await admin.from("whatsapp_vinculos").update({ code_projeto: projeto!.id, code_projeto_em: agora }).eq("user_id", userId);

  const linhas = [
    acao === "novo" ? "✅ Seu site ficou pronto!" : "✅ Mudança feita!",
    `👀 Veja: ${app}/s/r_${projeto!.chave}/`,
    feito.mensagem ? `\n${feito.mensagem.slice(0, 600)}` : "",
    "",
    "Quer mudar algo? Mande outro áudio, por exemplo: \"troca a foto do topo\" ou \"coloca o meu WhatsApp no botão\".",
    projeto!.slug ? "Para atualizar o site que está no ar, responda *publicar*." : "Gostou? Responda *publicar* que eu coloco no ar com um endereço próprio.",
    `💻 Para editar no computador: ${app}/app/code?projeto=${projeto!.id}`,
    feito.creditos ? `\n(Usou ${feito.creditos} créditos do Aura Code.)` : "",
  ];
  return linhas.filter((l, i) => l !== "" || i === 3).join("\n");
}
