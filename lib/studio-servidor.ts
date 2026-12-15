/** Créditos, trabalhos na fila e arquivos do Aura Studio (só servidor, sempre com o cliente admin e filtrando pelo usuário). */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CREDITOS_TESTE, VALIDADE_CREDITOS_DIAS, modeloStudio, planoStudio, type Formato } from "./studio";
import { MARCAS_PLANO, isPlanoPago } from "./precos";
import { assinaturaVale } from "./plans";
import { assinarAviso, chaveFal, enviarFal, entradaFal, entradaImagemParaVideo, entradaJuntar, resultadoFal, statusFal, urlSaida } from "./fal";
import { siteUrl } from "./seo";
import { log } from "./log";
import { notificarPronto } from "./studio-aviso";
import { simulacaoAtiva } from "./simulacao";

export type Tipo = "clipe" | "juntar" | "mixar" | "legenda" | "narracao" | "musica" | "cartao" | "reformatar" | "edicao";
export type VideoLinha = {
  id: string;
  user_id: string;
  tipo: Tipo;
  modelo: string;
  endpoint: string;
  pedido: string;
  prompt_final: string | null;
  com_imagem: boolean;
  duracao: number;
  formato: string;
  som: boolean;
  creditos: number;
  status: "fila" | "gerando" | "pronto" | "erro" | "demo";
  status_url: string | null;
  response_url: string | null;
  video_url: string | null;
  erro: string | null;
  projeto_id: string | null;
  passo: string | null;
  grupo: string | null;
  origem_id: string | null;
  imagem_path: string | null;
  arquivo_path: string | null;
  marca_aura: boolean;
  marca_id: string | null;
  lang: string;
  created_at: string;
};
export const CAMPOS_VIDEO =
  "id,user_id,tipo,modelo,endpoint,pedido,prompt_final,com_imagem,duracao,formato,som,creditos,status,status_url,response_url,video_url,erro,projeto_id,passo,grupo,origem_id,imagem_path,arquivo_path,marca_aura,marca_id,lang,created_at";

export const BUCKET = "studio";
const agoraIso = () => new Date().toISOString();

// ---------------------------------------------------------------- Arquivos (pasta privada "studio")

export async function urlAssinada(admin: SupabaseClient, path: string | null, segundos = 3600): Promise<string | null> {
  if (!path) return null;
  const { data } = await admin.storage.from(BUCKET).createSignedUrl(path, segundos);
  return data?.signedUrl ?? null;
}

/** Guarda uma imagem enviada (data URL) e devolve o caminho. */
export async function guardarImagem(admin: SupabaseClient, userId: string, dataUrl: string, nome: string): Promise<string | null> {
  const m = /^data:(image\/(png|jpe?g|webp));base64,(.+)$/.exec(dataUrl);
  if (!m) return null;
  const path = `${userId}/${nome}.${m[2] === "png" ? "png" : m[2] === "webp" ? "webp" : "jpg"}`;
  const { error } = await admin.storage.from(BUCKET).upload(path, Buffer.from(m[3], "base64"), { contentType: m[1], upsert: true });
  if (error) {
    log.warn("studio_imagem_nao_guardada", { err: error });
    return null;
  }
  return path;
}

/** Copia o vídeo pronto do fal para o nosso armazenamento (os links do fal podem expirar). */
export async function guardarVideo(admin: SupabaseClient, userId: string, id: string, url: string): Promise<string | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(40_000) });
    if (!r.ok) throw new Error(`baixar_${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const path = `${userId}/videos/${id}.mp4`;
    const { error } = await admin.storage.from(BUCKET).upload(path, buf, { contentType: "video/mp4", upsert: true });
    if (error) throw error;
    return path;
  } catch (err) {
    log.warn("studio_video_nao_guardado", { id, err });
    return null;
  }
}

/**
 * Duração real (segundos) de um vídeo guardado, lida do próprio arquivo com o Mediabunny (só os pedaços necessários,
 * por link assinado). Nunca confiar na duração que o navegador manda: ela define o preço do "outro formato" e dos extras.
 * Devolve null se não for vídeo, não abrir ou demorar demais.
 */
export async function medirDuracao(admin: SupabaseClient, path: string): Promise<number | null> {
  const url = await urlAssinada(admin, path, 600);
  if (!url) return null;
  const { Input, UrlSource, ALL_FORMATS } = await import("mediabunny");
  const input = new Input({ source: new UrlSource(url, { getRetryDelay: (n) => (n < 2 ? 1 : null), handleUnhandledError: () => {} }), formats: ALL_FORMATS });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rej) => {
    timer = setTimeout(() => rej(new Error("tempo_esgotado")), 20_000);
  });
  try {
    const medir = async () => {
      if (!(await input.getPrimaryVideoTrack())) return null;
      return input.computeDuration();
    };
    const d = await Promise.race([medir(), limite]);
    return typeof d === "number" && Number.isFinite(d) && d > 0 ? d : null;
  } catch (err) {
    log.warn("studio_duracao_nao_medida", { path, err });
    return null;
  } finally {
    clearTimeout(timer);
    input.dispose();
  }
}

/**
 * Duração para cobrar de um vídeo usado como origem de ação paga. Vídeo do editor ("edicao") é medido de novo no arquivo:
 * registros antigos guardavam a duração que o navegador mandava. null = não deu para medir (não cobra nem envia).
 */
export async function duracaoConfiavel(admin: SupabaseClient, v: Pick<VideoLinha, "tipo" | "duracao" | "arquivo_path">): Promise<number | null> {
  if (v.tipo !== "edicao") return v.duracao;
  const d = v.arquivo_path ? await medirDuracao(admin, v.arquivo_path) : null;
  return d === null ? null : Math.max(1, Math.ceil(d));
}

// ---------------------------------------------------------------- O que vai para o navegador

export type VideoPublico = {
  id: string; modelo: string; pedido: string; duracao: number; formato: string; som: boolean; creditos: number; status: VideoLinha["status"];
  video: string | null; erro: string | null; criado: string; comImagem: boolean; grupo: string | null; origem: string | null; tipo: Tipo; guardado: boolean;
};
export function videoPublico(v: VideoLinha, url?: string | null): VideoPublico {
  return {
    id: v.id, modelo: v.modelo, pedido: v.pedido, duracao: v.duracao, formato: v.formato, som: v.som, creditos: v.creditos,
    status: v.status, video: v.status === "pronto" ? (url ?? v.video_url) : null, erro: v.status === "erro" ? (v.erro ?? "falhou") : null,
    criado: v.created_at, comImagem: v.com_imagem, grupo: v.grupo, origem: v.origem_id, tipo: v.tipo, guardado: !!v.arquivo_path,
  };
}
/** Vários vídeos de uma vez, com os links assinados da cópia guardada (quando existe). */
export async function videosPublicos(admin: SupabaseClient, vs: VideoLinha[]): Promise<VideoPublico[]> {
  const mapa = await linksAssinados(admin, vs.map((v) => v.arquivo_path));
  return vs.map((v) => videoPublico(v, v.arquivo_path ? mapa.get(v.arquivo_path) : null));
}
export async function linksAssinados(admin: SupabaseClient, paths: (string | null)[]): Promise<Map<string, string>> {
  const lista = paths.filter((p): p is string => !!p);
  const mapa = new Map<string, string>();
  if (lista.length) {
    const { data } = await admin.storage.from(BUCKET).createSignedUrls(lista, 3600);
    for (const d of data ?? []) if (d.path && d.signedUrl) mapa.set(d.path, d.signedUrl);
  }
  return mapa;
}

// ---------------------------------------------------------------- Créditos

export async function saldoStudio(admin: SupabaseClient, userId: string): Promise<number> {
  const { data, error } = await admin.rpc("saldo_studio", { p_user: userId });
  if (error) throw error;
  return Number(data ?? 0);
}

type Motivo = "plano" | "pacote" | "teste" | "devolucao" | "ajuste" | "indicacao";
/** Soma créditos. `ref` repetido (o mesmo pagamento avisado duas vezes) não soma de novo. Créditos de plano vencem em 60 dias. */
export async function concederCreditos(admin: SupabaseClient, userId: string, delta: number, motivo: Motivo, ref: string, valorCentavos?: number) {
  const expira = motivo === "plano" ? new Date(Date.now() + VALIDADE_CREDITOS_DIAS * 86_400_000).toISOString() : null;
  const { error } = await admin.from("studio_creditos").insert({ user_id: userId, delta, motivo, ref, valor_centavos: valorCentavos ?? null, expira_em: expira });
  if (error && error.code !== "23505") throw error;
  return !error;
}

export const darCreditosTeste = (admin: SupabaseClient, userId: string) => concederCreditos(admin, userId, CREDITOS_TESTE, "teste", `teste:${userId}`);

/** Debita de forma atômica (função no banco). Devolve o saldo restante, ou null se não havia créditos. */
export async function gastarCreditos(admin: SupabaseClient, userId: string, qtd: number, ref: string): Promise<number | null> {
  const { data, error } = await admin.rpc("gastar_creditos_studio", { p_user: userId, p_qtd: qtd, p_ref: ref });
  if (error) throw error;
  return Number(data) < 0 ? null : Number(data);
}

/**
 * O trabalho pago foi criado: confirma o débito. Débito sem confirmação por mais de 1 hora (o servidor caiu entre cobrar e
 * criar) é devolvido pela rotina diária. Falhar aqui não derruba o pedido: a rotina também vê que o trabalho existe.
 */
export async function confirmarDebito(admin: SupabaseClient, ref: string) {
  const { error } = await admin.from("studio_creditos").update({ a_confirmar: false }).eq("ref", ref).eq("a_confirmar", true);
  if (error) log.error("studio_confirmar_debito_falhou", { ref, err: error });
}

/** Conta que nunca pagou o Studio (só créditos de teste): os vídeos saem com a tela final "Feito com Aura Studio". */
export async function contaGratis(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { count } = await admin.from("studio_creditos").select("id", { count: "exact", head: true }).eq("user_id", userId).in("motivo", ["plano", "pacote"]);
  return !count;
}

// ---------------------------------------------------------------- Fila do fal

/** O fal só alcança o site no ar (https). Na simulação local, o fal falso alcança o app em http (lib/simulacao.ts). */
const siteAlcancavel = () => siteUrl().startsWith("https://") || simulacaoAtiva();

export const urlAviso = (id: string) => (siteAlcancavel() ? `${siteUrl()}/api/studio/aviso?v=${id}&k=${assinarAviso(id)}` : undefined);

/** Endereço público (assinado) da imagem da tela final. Só funciona com o site no ar (https): o fal precisa baixar a imagem. */
export function urlTelaFinal(marca: string, formato: string): string | null {
  if (!siteAlcancavel()) return null;
  const f = formato.replace(":", "x");
  return `${siteUrl()}/api/studio/cartao?m=${encodeURIComponent(marca)}&f=${f}&k=${assinarAviso(`cartao:${marca}:${f}`)}`;
}

type NovoTrabalho = {
  id?: string; userId: string; tipo: Tipo; modelo: string; endpoint: string; pedido: string; entrada: unknown; duracao: number; formato: string;
  som?: boolean; creditos?: number; projetoId?: string | null; passo?: string | null; origemId?: string | null; grupo?: string | null;
  comImagem?: boolean; imagemPath?: string | null; marcaAura?: boolean; marcaId?: string | null; lang?: string; promptFinal?: string | null; custoUsd?: number;
};

/** Cria o registro e põe na fila do fal (com aviso de volta). Se o envio falhar, o registro fica como erro. */
export async function criarTrabalho(admin: SupabaseClient, t: NovoTrabalho): Promise<VideoLinha> {
  const { data, error } = await admin
    .from("studio_videos")
    .insert({
      ...(t.id ? { id: t.id } : {}), user_id: t.userId, tipo: t.tipo, modelo: t.modelo, endpoint: t.endpoint, pedido: t.pedido.slice(0, 1500), duracao: t.duracao, formato: t.formato,
      som: t.som ?? false, creditos: t.creditos ?? 0, status: "fila", projeto_id: t.projetoId ?? null, passo: t.passo ?? null, origem_id: t.origemId ?? null,
      grupo: t.grupo ?? null, com_imagem: t.comImagem ?? false, imagem_path: t.imagemPath ?? null, marca_aura: t.marcaAura ?? false,
      marca_id: t.marcaId ?? null, lang: t.lang ?? "pt", prompt_final: t.promptFinal ?? null, custo_usd: t.custoUsd ?? null,
    })
    .select(CAMPOS_VIDEO)
    .single();
  if (error || !data) throw error ?? new Error("insert_falhou");
  return enviarTrabalho(admin, data as VideoLinha, t.endpoint, t.entrada);
}

/** Envia (ou reenvia, numa etapa nova) um registro para a fila do fal. */
export async function enviarTrabalho(admin: SupabaseClient, v: VideoLinha, endpoint: string, entrada: unknown, mudar: Partial<VideoLinha> = {}): Promise<VideoLinha> {
  try {
    const envio = await enviarFal(endpoint, entrada, urlAviso(v.id));
    const status = mudar.status ?? "fila";
    await admin
      .from("studio_videos")
      .update({ ...mudar, status, endpoint, request_id: envio.request_id, status_url: envio.status_url, response_url: envio.response_url, updated_at: agoraIso() })
      .eq("id", v.id)
      .eq("user_id", v.user_id);
    return { ...v, ...mudar, status, endpoint, status_url: envio.status_url, response_url: envio.response_url };
  } catch (err) {
    log.error("studio_envio_falhou", { id: v.id, tipo: v.tipo, err });
    return falhou(admin, { ...v, ...mudar }, "envio");
  }
}

/**
 * Confere na fila do fal como está um trabalho e grava o resultado. Se falhou, devolve os créditos (fora de vídeo completo).
 * Também cuida dos passos de um clipe sozinho: "quadro" (continuar a cena) e a tela final dos vídeos de teste.
 */
export async function atualizarVideo(admin: SupabaseClient, v: VideoLinha): Promise<VideoLinha> {
  if ((v.status !== "fila" && v.status !== "gerando") || !v.status_url || !v.response_url || !chaveFal()) return v;
  try {
    const s = await statusFal(v.status_url);
    if (s.status === "IN_QUEUE" || s.status === "IN_PROGRESS") {
      const status = s.status === "IN_PROGRESS" || (v.passo && v.passo !== "video") ? "gerando" : "fila";
      if (status !== v.status) await tomarVez(admin, v, { status }); // condicional: não desfaz um "pronto" gravado por outra chamada
      return { ...v, status };
    }
    const r = s.error ? null : await resultadoFal(v.response_url).catch(() => null);
    const url = urlSaida(r);
    if (!url) {
      // A tela final de um clipe de teste falhou: entrega o clipe sem ela (o que importa é o vídeo do cliente).
      if (v.tipo === "clipe" && (v.passo === "cartao" || v.passo === "marca") && v.video_url) return await concluir(admin, v, v.video_url);
      return await falhou(admin, v, s.error_type ?? s.error ?? "sem_saida", true);
    }
    return await passoSeguinte(admin, v, url, r?.duration_ms);
  } catch (err) {
    log.warn("studio_consulta_falhou", { video: v.id, err });
    return v;
  }
}

/**
 * Toma a vez numa troca de etapa: só segue quem mudar a linha enquanto ela ainda aponta para o mesmo trabalho do fal
 * (mesmo status_url). O navegador, o aviso do fal e a rotina podem conferir o mesmo clipe ao mesmo tempo: sem isso,
 * cada um mandaria um vídeo novo ao fal (pago) ou repetiria o aviso de "pronto". Quem perde não faz nada.
 * Nas trocas que enviam um trabalho novo, status_url fica vazio até o envio gravar o novo (quem chegar nesse meio espera).
 */
async function tomarVez(admin: SupabaseClient, v: VideoLinha, mudar: Record<string, unknown>): Promise<boolean> {
  if (!v.status_url) return false;
  const { data, error } = await admin
    .from("studio_videos")
    .update({ ...mudar, updated_at: agoraIso() })
    .eq("id", v.id)
    .eq("user_id", v.user_id)
    .in("status", ["fila", "gerando"])
    .eq("status_url", v.status_url)
    .select("id");
  if (error) log.warn("studio_tomar_vez_falhou", { id: v.id, err: error });
  return !error && !!data?.length;
}

/** Linha atual do banco (quando outra chamada levou a vez). */
async function reler(admin: SupabaseClient, v: VideoLinha): Promise<VideoLinha> {
  const { data } = await admin.from("studio_videos").select(CAMPOS_VIDEO).eq("id", v.id).eq("user_id", v.user_id).maybeSingle();
  return (data as VideoLinha | null) ?? v;
}

const NOVO_ENVIO = { status: "gerando", status_url: null, response_url: null } as const;

async function passoSeguinte(admin: SupabaseClient, v: VideoLinha, url: string, duracaoMs?: number): Promise<VideoLinha> {
  if (v.tipo === "clipe" && v.passo === "quadro") {
    // Continuar a cena: com o último quadro do vídeo anterior, gera o próximo trecho.
    const m = modeloStudio(v.modelo);
    if (!m) return falhou(admin, v, "modelo");
    if (!(await tomarVez(admin, v, { ...NOVO_ENVIO, passo: "video" }))) return reler(admin, v);
    const entrada = entradaFal(m, { prompt: v.prompt_final ?? v.pedido, duracao: v.duracao, formato: v.formato as Formato, som: v.som, imagem: url });
    return enviarTrabalho(admin, { ...v, ...NOVO_ENVIO, passo: "video" }, m.endpoints.imagem, entrada, { passo: "video", status: "gerando" });
  }
  if (v.tipo === "clipe" && !v.projeto_id && v.marca_aura && v.passo !== "cartao" && v.passo !== "marca") {
    // Vídeo de teste grátis: transforma a tela final "Feito com Aura Studio" em vídeo...
    const tela = urlTelaFinal("aura", v.formato);
    if (!tela) return concluir(admin, v, url);
    if (!(await tomarVez(admin, v, { ...NOVO_ENVIO, passo: "cartao", video_url: url }))) return reler(admin, v);
    return enviarTrabalho(admin, { ...v, ...NOVO_ENVIO, passo: "cartao", video_url: url }, "fal-ai/ffmpeg-api/compose", entradaImagemParaVideo(tela, 2000), { passo: "cartao", video_url: url, status: "gerando" });
  }
  if (v.tipo === "clipe" && v.passo === "cartao" && v.video_url) {
    // ... e junta no fim do clipe.
    if (!(await tomarVez(admin, v, { ...NOVO_ENVIO, passo: "marca" }))) return reler(admin, v);
    return enviarTrabalho(admin, { ...v, ...NOVO_ENVIO, passo: "marca" }, "fal-ai/ffmpeg-api/merge-videos", entradaJuntar([v.video_url, url]), { passo: "marca", status: "gerando" });
  }
  if (v.projeto_id) {
    // Etapa de um vídeo completo: só grava; quem monta é avancarProjeto (studio-fluxo).
    const duracao = duracaoMs ? Math.max(1, Math.round(duracaoMs / 1000)) : v.duracao;
    if (!(await tomarVez(admin, v, { status: "pronto", video_url: url, duracao }))) return reler(admin, v);
    return { ...v, status: "pronto", video_url: url, duracao };
  }
  return concluir(admin, v, url);
}

/** Clipe (ou outro formato) pronto: grava, guarda a cópia e avisa a pessoa. Só uma chamada faz isso (tomarVez). */
async function concluir(admin: SupabaseClient, v: VideoLinha, url: string): Promise<VideoLinha> {
  if (!(await tomarVez(admin, v, { status: "pronto", video_url: url }))) return reler(admin, v);
  const path = await guardarVideo(admin, v.user_id, v.id, url);
  if (path) await admin.from("studio_videos").update({ arquivo_path: path }).eq("id", v.id).eq("user_id", v.user_id);
  await notificarPronto(admin, v.user_id, v.lang).catch(() => {});
  return { ...v, status: "pronto", video_url: url, arquivo_path: path };
}

/** Marca como erro e devolve os créditos (uma vez só: ref "devolucao:<id>"). No vídeo completo, quem devolve é o projeto. */
export async function falhou(admin: SupabaseClient, v: VideoLinha, motivo: string, conferirVez = false): Promise<VideoLinha> {
  const erro = String(motivo).slice(0, 200);
  // Erro e devolução na mesma transação (falhar_video). Vindo de uma consulta ao fal (conferirVez), só marca erro se ninguém
  // já tiver levado o trabalho para a etapa seguinte.
  if (conferirVez && !v.status_url) return reler(admin, v);
  const { data: marcou, error } = await admin.rpc("falhar_video", { p_id: v.id, p_user: v.user_id, p_erro: erro, p_status_url: conferirVez ? v.status_url : null });
  if (error) throw error; // a próxima consulta ou a rotina diária tenta de novo
  if (!marcou) return reler(admin, v);
  log.info("studio_trabalho_falhou", { id: v.id, tipo: v.tipo, motivo: erro });
  return { ...v, status: "erro", erro };
}

/**
 * Quantos kits de marca a conta pode ter: o maior entre o plano do chat (MARCAS_PLANO, desde a 1.11.0)
 * e um plano antigo só do Studio que ainda esteja valendo.
 */
export async function limiteDeMarcas(admin: SupabaseClient, userId: string): Promise<number> {
  const [{ data: sub }, { data: assin }] = await Promise.all([
    admin.from("subscriptions").select("plan,status,current_period_end,provider_subscription_id").eq("user_id", userId).maybeSingle(),
    admin.from("studio_assinaturas").select("plano,status,current_period_end,provider_subscription_id").eq("user_id", userId).maybeSingle(),
  ]);
  const doChat = sub && assinaturaVale(sub) && isPlanoPago(sub.plan) ? MARCAS_PLANO[sub.plan] : 0;
  const doStudio = assin && assinaturaVale(assin) ? (planoStudio(assin.plano)?.marcas ?? 0) : 0;
  return Math.max(doChat, doStudio);
}
