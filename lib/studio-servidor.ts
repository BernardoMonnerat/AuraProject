/** Créditos e vídeos do Aura Studio no banco (só servidor, sempre com o cliente admin e filtrando pelo usuário). */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CREDITOS_TESTE } from "./studio";
import { chaveFal, resultadoFal, statusFal } from "./fal";
import { log } from "./log";

export type VideoLinha = {
  id: string;
  user_id: string;
  modelo: string;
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
  created_at: string;
};
export const CAMPOS_VIDEO = "id,user_id,modelo,pedido,prompt_final,com_imagem,duracao,formato,som,creditos,status,status_url,response_url,video_url,erro,created_at";

/** O que vai para o navegador (sem as URLs internas da fila). */
export const videoPublico = (v: VideoLinha) => ({
  id: v.id, modelo: v.modelo, pedido: v.pedido, duracao: v.duracao, formato: v.formato, som: v.som, creditos: v.creditos,
  status: v.status, video: v.video_url, erro: v.status === "erro" ? (v.erro ?? "falhou") : null, criado: v.created_at, comImagem: v.com_imagem,
});

export async function saldoStudio(admin: SupabaseClient, userId: string): Promise<number> {
  const { data, error } = await admin.rpc("saldo_studio", { p_user: userId });
  if (error) throw error;
  return Number(data ?? 0);
}

/** Soma créditos. `ref` repetido (o mesmo pagamento avisado duas vezes) não soma de novo. */
export async function concederCreditos(admin: SupabaseClient, userId: string, delta: number, motivo: "plano" | "pacote" | "teste" | "devolucao" | "ajuste", ref: string) {
  const { error } = await admin.from("studio_creditos").insert({ user_id: userId, delta, motivo, ref });
  if (error && error.code !== "23505") throw error;
  return !error;
}

/** Créditos de teste: uma vez por conta, na primeira visita ao Studio. */
export const darCreditosTeste = (admin: SupabaseClient, userId: string) => concederCreditos(admin, userId, CREDITOS_TESTE, "teste", `teste:${userId}`);

/** Debita de forma atômica (função no banco). Devolve o saldo restante, ou null se não havia créditos. */
export async function gastarCreditos(admin: SupabaseClient, userId: string, qtd: number, ref: string): Promise<number | null> {
  const { data, error } = await admin.rpc("gastar_creditos_studio", { p_user: userId, p_qtd: qtd, p_ref: ref });
  if (error) throw error;
  return Number(data) < 0 ? null : Number(data);
}

/**
 * Confere na fila do fal como está um vídeo e grava o resultado. Se falhou, devolve os créditos.
 * Usado quando o navegador pergunta (a cada poucos segundos) e quando o fal avisa que terminou.
 */
export async function atualizarVideo(admin: SupabaseClient, v: VideoLinha): Promise<VideoLinha> {
  if ((v.status !== "fila" && v.status !== "gerando") || !v.status_url || !v.response_url || !chaveFal()) return v;
  try {
    const s = await statusFal(v.status_url);
    if (s.status === "IN_QUEUE" || s.status === "IN_PROGRESS") {
      const status = s.status === "IN_PROGRESS" ? "gerando" : "fila";
      if (status !== v.status) await admin.from("studio_videos").update({ status, updated_at: new Date().toISOString() }).eq("id", v.id).eq("user_id", v.user_id);
      return { ...v, status };
    }
    // COMPLETED: pode ter dado certo ou errado.
    const r = s.error ? null : await resultadoFal(v.response_url).catch(() => null);
    const url = r?.video?.url;
    if (url && /^https:\/\//.test(url)) {
      await admin.from("studio_videos").update({ status: "pronto", video_url: url, updated_at: new Date().toISOString() }).eq("id", v.id).eq("user_id", v.user_id);
      return { ...v, status: "pronto", video_url: url };
    }
    return await falhou(admin, v, s.error_type ?? s.error ?? "sem_video");
  } catch (err) {
    // Erro de rede na consulta: não muda nada, tenta de novo na próxima pergunta.
    log.warn("studio_consulta_falhou", { video: v.id, err });
    return v;
  }
}

/** Marca o vídeo como erro e devolve os créditos (uma vez só: ref "devolucao:<id>"). */
export async function falhou(admin: SupabaseClient, v: VideoLinha, motivo: string): Promise<VideoLinha> {
  const erro = String(motivo).slice(0, 200);
  await admin.from("studio_videos").update({ status: "erro", erro, updated_at: new Date().toISOString() }).eq("id", v.id).eq("user_id", v.user_id);
  await concederCreditos(admin, v.user_id, v.creditos, "devolucao", `devolucao:${v.id}`);
  log.info("studio_video_falhou", { video: v.id, motivo: erro });
  return { ...v, status: "erro", erro };
}
