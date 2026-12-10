import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, bodyTooLarge, clientIp } from "@/lib/security";
import { isRecord, str, oneOf, bool, rejectUnknownKeys, ValidationError } from "@/lib/validate";
import { siteUrl } from "@/lib/seo";
import { getModel } from "@/lib/models";
import { completar } from "@/lib/ia-simples";
import { assinarAviso, chaveFal, enviarFal, entradaFal } from "@/lib/fal";
import { serverEnv } from "@/lib/env";
import {
  creditosDoVideo, escolherModeloStudio, modeloStudio, planoStudio, LIMITE_IMAGEM_BYTES, LIMITE_PEDIDO, MODELOS_STUDIO, type Formato,
} from "@/lib/studio";
import { CAMPOS_VIDEO, darCreditosTeste, falhou, gastarCreditos, saldoStudio, videoPublico, type VideoLinha } from "@/lib/studio-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
const CHAVES = ["pedido", "modelo", "duracao", "formato", "som", "imagem", "melhorar", "lang"] as const;
const IMAGEM = /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/;

/** Saldo, assinatura e vídeos da conta. Visitante recebe só { logado: false }. Primeira visita ganha os créditos de teste. */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const demo = !chaveFal();
  if (!user) return resp({ logado: false, demo });
  const admin = createAdminClient();
  if (!admin) return resp({ logado: true, demo: true, saldo: 0, plano: null, videos: [] });
  try {
    await darCreditosTeste(admin, user.id);
    const [saldo, { data: assin }, { data: videos }] = await Promise.all([
      saldoStudio(admin, user.id),
      admin.from("studio_assinaturas").select("plano,status,current_period_end").eq("user_id", user.id).maybeSingle(),
      admin.from("studio_videos").select(CAMPOS_VIDEO).eq("user_id", user.id).order("created_at", { ascending: false }).limit(40),
    ]);
    const ativo = assin && assin.status === "active" && (!assin.current_period_end || new Date(assin.current_period_end) > new Date());
    return resp({
      logado: true,
      demo,
      saldo,
      plano: ativo ? { id: assin.plano, nome: planoStudio(assin.plano)?.nome ?? assin.plano, renova: assin.current_period_end } : null,
      videos: ((videos ?? []) as VideoLinha[]).map(videoPublico),
    });
  } catch (err) {
    // Tabelas ainda não criadas (migração não rodou): a tela mostra o modo de demonstração.
    log.warn("studio_get_falhou", { err });
    return resp({ logado: true, demo: true, saldo: 0, plano: null, videos: [], faltaBanco: true });
  }
}

/** Gera um vídeo: confere o pedido, debita os créditos e põe na fila do fal. Falhou ao enviar? Devolve os créditos. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (bodyTooLarge(req, LIMITE_IMAGEM_BYTES * 1.4 + 20_000)) return resp({ erro: "imagem_grande" }, 413);
  const ip = clientIp(req);
  if (!hit(`studio:${ip}`, 12, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);

  const raw: unknown = await req.json().catch(() => null);
  if (!isRecord(raw)) return resp({ erro: "pedido" }, 400);
  let pedido: string;
  try {
    rejectUnknownKeys(raw, CHAVES);
    pedido = str(raw.pedido, { field: "pedido", min: 3, max: LIMITE_PEDIDO });
  } catch (err) {
    if (err instanceof ValidationError) return resp({ erro: "pedido" }, 400);
    throw err;
  }
  const imagem = typeof raw.imagem === "string" && raw.imagem ? raw.imagem : null;
  if (imagem && (!IMAGEM.test(imagem) || imagem.length > LIMITE_IMAGEM_BYTES * 1.37)) return resp({ erro: "imagem" }, 400);
  const pedidoModelo = oneOf(raw.modelo, ["auto", ...MODELOS_STUDIO.map((m) => m.id)] as const, "auto");
  const m = modeloStudio(pedidoModelo === "auto" ? escolherModeloStudio(pedido, !!imagem) : pedidoModelo)!;
  const duracao = m.duracoes.includes(Number(raw.duracao)) ? Number(raw.duracao) : m.duracoes[0];
  const formato = (m.formatos.includes(raw.formato as Formato) ? raw.formato : m.formatos[0]) as Formato;
  const som = m.som && bool(raw.som, true);
  const melhorar = bool(raw.melhorar, true);
  const creditos = creditosDoVideo(m, duracao, som);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);

  const admin = createAdminClient();
  // Modo de demonstração: sem chave do fal (ou sem banco), nada é gerado nem cobrado.
  if (!chaveFal() || !admin) {
    return resp({ demo: true, video: { id: `demo-${Date.now()}`, modelo: m.id, pedido, duracao, formato, som, creditos, status: "demo", video: null, erro: null, criado: new Date().toISOString(), comImagem: !!imagem } });
  }

  // 1) Cria o registro e debita (de forma atômica, no banco).
  const { data: novo, error: e1 } = await admin
    .from("studio_videos")
    .insert({ user_id: user.id, modelo: m.id, endpoint: imagem ? m.endpoints.imagem : m.endpoints.texto, pedido, com_imagem: !!imagem, duracao, formato, som, creditos, status: "fila" })
    .select(CAMPOS_VIDEO)
    .single();
  if (e1 || !novo) {
    log.error("studio_insert_falhou", { err: e1 });
    return resp({ erro: "banco" }, 500);
  }
  const v = novo as VideoLinha;
  const saldo = await gastarCreditos(admin, user.id, creditos, `video:${v.id}`).catch((err) => {
    log.error("studio_debito_falhou", { err });
    return undefined;
  });
  if (saldo === null || saldo === undefined) {
    await admin.from("studio_videos").delete().eq("id", v.id).eq("user_id", user.id);
    return saldo === null ? resp({ erro: "sem_creditos", precisa: creditos, saldo: await saldoStudio(admin, user.id) }, 402) : resp({ erro: "banco" }, 500);
  }

  // 2) Melhora o pedido (opcional; custa frações de centavo numa IA rápida). Se falhar, segue com o pedido original.
  let prompt = pedido;
  if (melhorar && serverEnv().openRouterApiKey) {
    const ia = getModel("gemini-flash") ?? getModel("gpt-mini");
    try {
      const r = await completar({
        modelo: ia!.openRouterId,
        maxTokens: 400,
        temperatura: 0.4,
        signal: AbortSignal.timeout(12_000),
        mensagens: [
          { role: "system", content: "You rewrite short video ideas into one rich prompt for an AI video model. Keep the user's intent, language of any spoken lines, brand names and text exactly. Describe subject, action, setting, camera movement, lighting and mood in 60 to 110 words. If the video has dialogue, keep it in quotes in the original language. Output only the prompt." },
          { role: "user", content: `${imagem ? "(The video starts from the user's photo; animate it.)\n" : ""}${pedido}` },
        ],
      });
      if (r.texto.trim().length > 20) prompt = r.texto.trim().slice(0, 2000);
    } catch (err) {
      log.warn("studio_melhorar_falhou", { err });
    }
  }

  // 3) Põe na fila do fal, com aviso de volta quando terminar.
  try {
    const aviso = siteUrl().startsWith("https://") ? `${siteUrl()}/api/studio/aviso?v=${v.id}&k=${assinarAviso(v.id)}` : undefined;
    const envio = await enviarFal(imagem ? m.endpoints.imagem : m.endpoints.texto, entradaFal(m, { prompt, duracao, formato, som, imagem }), aviso);
    await admin
      .from("studio_videos")
      .update({ request_id: envio.request_id, status_url: envio.status_url, response_url: envio.response_url, prompt_final: prompt, updated_at: new Date().toISOString() })
      .eq("id", v.id)
      .eq("user_id", user.id);
    log.info("studio_video_enviado", { user: user.id, modelo: m.id, creditos });
    return resp({ video: videoPublico({ ...v, prompt_final: prompt }), saldo });
  } catch (err) {
    log.error("studio_envio_falhou", { err });
    const f = await falhou(admin, v, "envio");
    return resp({ video: videoPublico(f), saldo: saldo + creditos, erro: "envio" }, 502);
  }
}
