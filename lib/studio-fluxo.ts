/**
 * Vídeo completo (projeto) do Aura Studio: monta o vídeo em etapas, cada uma um trabalho na fila do fal.
 *
 *   cenas ─► juntar ─► som (narração + música) ─► legenda ─► tela final ─► guardar ─► pronto
 *
 * Cada chamada de avancarProjeto olha onde o projeto está e dá o próximo passo. É chamada quando o navegador
 * pergunta, quando o fal avisa que um trabalho terminou e pela rotina diária (se ninguém estiver olhando).
 * A troca de etapa é "quem chegar primeiro leva" (update ... where etapa = atual): nunca envia a mesma etapa duas vezes.
 *
 * Créditos: o projeto todo é cobrado de uma vez. Se uma cena falhar, devolve tudo. Se um extra falhar
 * (legenda, voz, música), o vídeo sai sem ele e os créditos desse extra voltam.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EXTRAS_STUDIO, ENDPOINTS_FERRAMENTAS, type CenaPlano, type ExtrasProjeto } from "./studio";
import { entradaImagemParaVideo, entradaJuntar, entradaLegenda, entradaMixar } from "./fal";
import {
  atualizarVideo, CAMPOS_VIDEO, concederCreditos, criarTrabalho, guardarVideo, urlTelaFinal, type VideoLinha,
} from "./studio-servidor";
import { notificarPronto } from "./studio-aviso";
import { log } from "./log";

export type CenaSalva = CenaPlano & { videoId: string };
export type Aviso = { codigo: "legenda" | "som" | "narracao" | "musica" | "tela"; creditos: number };
export type Projeto = {
  id: string; user_id: string; titulo: string; formato: string; roteiro: { cenas: CenaSalva[] }; extras: ExtrasProjeto;
  marca_id: string | null; marca_aura: boolean; lang: string; status: "gerando" | "montando" | "pronto" | "erro"; etapa: string;
  base_url: string | null; video_url: string | null; arquivo_path: string | null; creditos: number; avisos: Aviso[]; erro: string | null; created_at: string;
};
export const CAMPOS_PROJETO = "id,user_id,titulo,formato,roteiro,extras,marca_id,marca_aura,lang,status,etapa,base_url,video_url,arquivo_path,creditos,avisos,erro,created_at";

export function projetoPublico(p: Projeto, url?: string | null) {
  return {
    id: p.id, titulo: p.titulo, formato: p.formato, status: p.status, etapa: p.etapa, criado: p.created_at, creditos: p.creditos,
    video: p.status === "pronto" ? (url ?? p.video_url) : null, erro: p.erro, avisos: p.avisos.map((a) => a.codigo),
    cenas: p.roteiro.cenas.length, duracao: p.roteiro.cenas.reduce((s, c) => s + c.duracao, 0), extras: p.extras, guardado: !!p.arquivo_path,
  };
}

const ORDEM = ["audio", "legenda", "cartao", "final"] as const;
const agoraIso = () => new Date().toISOString();
const terminou = (v?: VideoLinha) => !!v && (v.status === "pronto" || v.status === "erro");

/** Troca de etapa só se ainda estiver na etapa esperada. Devolve false se outra chamada já trocou. */
async function trocar(admin: SupabaseClient, p: Projeto, de: string, para: string, extra: Partial<Projeto> = {}): Promise<boolean> {
  const { data } = await admin
    .from("studio_projetos")
    .update({ ...extra, etapa: para, status: para === "final" ? "montando" : extra.status ?? (para === "cenas" ? "gerando" : "montando"), updated_at: agoraIso() })
    .eq("id", p.id)
    .eq("user_id", p.user_id)
    .eq("etapa", de)
    .select("id");
  if (data?.length) Object.assign(p, extra, { etapa: para });
  return !!data?.length;
}

/** A próxima etapa que se aplica a este projeto, depois de `atual`. */
function proxima(p: Projeto, atual: (typeof ORDEM)[number] | "cenas"): (typeof ORDEM)[number] {
  const i = atual === "cenas" ? 0 : ORDEM.indexOf(atual) + 1;
  for (const e of ORDEM.slice(i)) {
    if (e === "audio" && (p.extras.narracao || p.extras.musica)) return e;
    if (e === "legenda" && p.extras.legenda) return e;
    if (e === "cartao" && (p.marca_aura || (p.extras.telaFinal && p.marca_id))) return e;
    if (e === "final") return e;
  }
  return "final";
}

async function avisar(admin: SupabaseClient, p: Projeto, codigo: Aviso["codigo"], creditos: number) {
  if (p.avisos.some((a) => a.codigo === codigo)) return;
  if (creditos > 0) await concederCreditos(admin, p.user_id, creditos, "devolucao", `devolucao:projeto:${p.id}:${codigo}`);
  p.avisos = [...p.avisos, { codigo, creditos }];
  await admin.from("studio_projetos").update({ avisos: p.avisos }).eq("id", p.id).eq("user_id", p.user_id);
}

async function falharProjeto(admin: SupabaseClient, p: Projeto, motivo: string): Promise<Projeto> {
  const jaDevolvido = p.avisos.reduce((s, a) => s + a.creditos, 0);
  const resto = p.creditos - jaDevolvido;
  if (resto > 0) await concederCreditos(admin, p.user_id, resto, "devolucao", `devolucao:projeto:${p.id}`);
  await admin.from("studio_projetos").update({ status: "erro", erro: motivo.slice(0, 200), updated_at: agoraIso() }).eq("id", p.id).eq("user_id", p.user_id);
  log.info("studio_projeto_falhou", { projeto: p.id, motivo });
  return { ...p, status: "erro", erro: motivo };
}

export async function avancarProjeto(admin: SupabaseClient, p: Projeto): Promise<Projeto> {
  if (p.status === "pronto" || p.status === "erro") return p;

  // Trabalhos do projeto: os criados para ele e as cenas que já existiam (acabamento de um clipe pronto).
  const ids = p.roteiro.cenas.map((c) => c.videoId);
  const [{ data: deles }, { data: cenasAntigas }] = await Promise.all([
    admin.from("studio_videos").select(CAMPOS_VIDEO).eq("user_id", p.user_id).eq("projeto_id", p.id),
    admin.from("studio_videos").select(CAMPOS_VIDEO).eq("user_id", p.user_id).in("id", ids),
  ]);
  const mapa = new Map<string, VideoLinha>();
  for (const v of [...((cenasAntigas ?? []) as VideoLinha[]), ...((deles ?? []) as VideoLinha[])]) mapa.set(v.id, v);
  for (const v of [...mapa.values()]) if (v.status === "fila" || v.status === "gerando") mapa.set(v.id, await atualizarVideo(admin, v));
  const lista = [...mapa.values()];
  const passo = (nome: string) => lista.filter((v) => v.passo === nome).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const duracaoMs = p.roteiro.cenas.reduce((s, c) => s + (mapa.get(c.videoId)?.duracao ?? c.duracao), 0) * 1000;
  const base = { userId: p.user_id, modelo: "ferramenta", formato: p.formato, duracao: Math.round(duracaoMs / 1000), projetoId: p.id, lang: p.lang };

  try {
    // 1) Cenas
    if (p.etapa === "cenas") {
      const cenas = p.roteiro.cenas.map((c) => mapa.get(c.videoId));
      if (cenas.some((v) => !v || v.status === "erro")) return falharProjeto(admin, p, "cena");
      if (!cenas.every((v) => v!.status === "pronto" && v!.video_url)) return p;
      const urls = cenas.map((v) => v!.video_url!);
      if (urls.length === 1) {
        const prox = proxima(p, "cenas");
        if (await trocar(admin, p, "cenas", prox, { base_url: urls[0] })) return avancarProjeto(admin, p);
        return p;
      }
      if (await trocar(admin, p, "cenas", "juntar")) {
        await criarTrabalho(admin, { ...base, tipo: "juntar", endpoint: ENDPOINTS_FERRAMENTAS.juntar, pedido: "Juntar cenas", passo: "juntar", entrada: entradaJuntar(urls) });
      }
      return p;
    }
    // 2) Juntar
    if (p.etapa === "juntar") {
      const j = passo("juntar");
      if (!terminou(j)) return p;
      if (j!.status === "erro" || !j!.video_url) return falharProjeto(admin, p, "juntar");
      if (await trocar(admin, p, "juntar", proxima(p, "cenas"), { base_url: j!.video_url })) return avancarProjeto(admin, p);
      return p;
    }
    // 3) Som: espera narração e música (enviadas junto com as cenas) e mistura no vídeo.
    if (p.etapa === "audio") {
      const n = p.extras.narracao ? passo("narracao") : undefined;
      const m = p.extras.musica ? passo("musica") : undefined;
      if ((p.extras.narracao && !terminou(n)) || (p.extras.musica && !terminou(m))) return p;
      const audios: string[] = [];
      if (n?.status === "pronto" && n.video_url) audios.push(n.video_url);
      else if (p.extras.narracao) await avisar(admin, p, "narracao", EXTRAS_STUDIO.narracao.creditos);
      if (m?.status === "pronto" && m.video_url) audios.push(m.video_url);
      else if (p.extras.musica) await avisar(admin, p, "musica", EXTRAS_STUDIO.musica.creditos);
      if (!audios.length) {
        if (await trocar(admin, p, "audio", proxima(p, "audio"))) return avancarProjeto(admin, p);
        return p;
      }
      if (await trocar(admin, p, "audio", "mixando")) {
        await criarTrabalho(admin, { ...base, tipo: "mixar", endpoint: ENDPOINTS_FERRAMENTAS.mixar, pedido: "Som do vídeo", passo: "mixar", entrada: entradaMixar(p.base_url!, duracaoMs, audios) });
      }
      return p;
    }
    if (p.etapa === "mixando") {
      const x = passo("mixar");
      if (!terminou(x)) return p;
      if (x!.status === "erro" || !x!.video_url) {
        const devolver = (p.extras.narracao ? EXTRAS_STUDIO.narracao.creditos : 0) + (p.extras.musica ? EXTRAS_STUDIO.musica.creditos : 0);
        await avisar(admin, p, "som", devolver);
        if (await trocar(admin, p, "mixando", proxima(p, "audio"))) return avancarProjeto(admin, p);
        return p;
      }
      if (await trocar(admin, p, "mixando", proxima(p, "audio"), { base_url: x!.video_url })) return avancarProjeto(admin, p);
      return p;
    }
    // 4) Legenda
    if (p.etapa === "legenda") {
      if (await trocar(admin, p, "legenda", "legendando")) {
        await criarTrabalho(admin, { ...base, tipo: "legenda", endpoint: EXTRAS_STUDIO.legenda.endpoint, pedido: "Legenda", passo: "legenda", entrada: entradaLegenda(p.base_url!, p.lang === "en" ? "en" : "pt") });
      }
      return p;
    }
    if (p.etapa === "legendando") {
      const l = passo("legenda");
      if (!terminou(l)) return p;
      if (l!.status === "erro" || !l!.video_url) {
        await avisar(admin, p, "legenda", EXTRAS_STUDIO.legenda.creditos);
        if (await trocar(admin, p, "legendando", proxima(p, "legenda"))) return avancarProjeto(admin, p);
        return p;
      }
      if (await trocar(admin, p, "legendando", proxima(p, "legenda"), { base_url: l!.video_url })) return avancarProjeto(admin, p);
      return p;
    }
    // 5) Tela final (marca do cliente, ou "Feito com Aura Studio" no teste grátis): imagem → vídeo → junta no fim.
    if (p.etapa === "cartao") {
      const tela = urlTelaFinal(p.marca_aura ? "aura" : p.marca_id!, p.formato);
      if (!tela) {
        if (await trocar(admin, p, "cartao", "final")) return avancarProjeto(admin, p);
        return p;
      }
      if (await trocar(admin, p, "cartao", "cartao-img")) {
        await criarTrabalho(admin, { ...base, duracao: 3, tipo: "cartao", endpoint: ENDPOINTS_FERRAMENTAS.mixar, pedido: "Tela final", passo: "cartao", entrada: entradaImagemParaVideo(tela, 2500) });
      }
      return p;
    }
    if (p.etapa === "cartao-img") {
      const c = passo("cartao");
      if (!terminou(c)) return p;
      if (c!.status === "erro" || !c!.video_url) {
        await avisar(admin, p, "tela", 0);
        if (await trocar(admin, p, "cartao-img", "final")) return avancarProjeto(admin, p);
        return p;
      }
      if (await trocar(admin, p, "cartao-img", "cartao-juntar")) {
        await criarTrabalho(admin, { ...base, tipo: "juntar", endpoint: ENDPOINTS_FERRAMENTAS.juntar, pedido: "Tela final", passo: "cartao-juntar", entrada: entradaJuntar([p.base_url!, c!.video_url]) });
      }
      return p;
    }
    if (p.etapa === "cartao-juntar") {
      const c = passo("cartao-juntar");
      if (!terminou(c)) return p;
      if (c!.status === "erro" || !c!.video_url) {
        await avisar(admin, p, "tela", 0);
        if (await trocar(admin, p, "cartao-juntar", "final")) return avancarProjeto(admin, p);
        return p;
      }
      if (await trocar(admin, p, "cartao-juntar", "final", { base_url: c!.video_url })) return avancarProjeto(admin, p);
      return p;
    }
    // 6) Guarda a cópia e entrega.
    if (p.etapa === "final") {
      if (!(await trocar(admin, p, "final", "guardando"))) return p;
      const url = p.base_url!;
      const path = await guardarVideo(admin, p.user_id, `projeto-${p.id}`, url);
      await admin.from("studio_projetos").update({ status: "pronto", etapa: "pronto", video_url: url, arquivo_path: path, updated_at: agoraIso() }).eq("id", p.id).eq("user_id", p.user_id);
      await notificarPronto(admin, p.user_id, p.lang).catch(() => {});
      log.info("studio_projeto_pronto", { projeto: p.id });
      return { ...p, status: "pronto", etapa: "pronto", video_url: url, arquivo_path: path };
    }
  } catch (err) {
    log.error("studio_projeto_etapa_falhou", { projeto: p.id, etapa: p.etapa, err });
  }
  return p;
}
