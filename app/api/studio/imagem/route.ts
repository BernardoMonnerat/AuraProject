import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, bodyTooLarge, clientIp, jsonComLimite } from "@/lib/security";
import { isRecord, str, oneOf, rejectUnknownKeys, ValidationError } from "@/lib/validate";
import { chaveFal, rodarFal } from "@/lib/fal";
import { creditosNoDolar, fatorDolar } from "@/lib/cambio";
import {
  creditosDaImagem, modeloImagem, FORMATOS_IMAGEM, LIMITE_IMAGEM_BYTES, LIMITE_PEDIDO, MAX_IMAGENS_POR_PEDIDO, MAX_REFERENCIAS, MODELOS_IMAGEM,
  type FormatoImagem, type Resolucao,
} from "@/lib/studio";
import { BUCKET, concederCreditos, confirmarDebito, gastarCreditos, guardarImagem, linksAssinados, saldoStudio, urlAssinada } from "@/lib/studio-servidor";
import { conferirPedido, respostaBloqueio } from "@/lib/studio-moderacao";

/**
 * Imagens do Studio com Nano Banana (Google) pelo fal.ai.
 * GET: as últimas imagens da conta (links assinados) e o saldo.
 * POST { pedido, modelo, formato, resolucao, quantidade, referencias? }: cria (sem referências) ou edita (com até 3 fotos).
 * Cobra antes (débito atômico) e devolve os créditos se o fal falhar. Sem FAL_KEY: modo demonstração, nada é cobrado.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
const CHAVES = ["pedido", "modelo", "formato", "resolucao", "quantidade", "referencias", "lang"] as const;
const IMAGEM = /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/;
const LIMITE_CORPO = LIMITE_IMAGEM_BYTES * 1.4 * MAX_REFERENCIAS + 20_000;

type Linha = { id: string; modelo: string; acao: string; pedido: string; formato: string; resolucao: string; quantidade: number; creditos: number; arquivos: string[]; created_at: string };
const CAMPOS = "id,modelo,acao,pedido,formato,resolucao,quantidade,creditos,arquivos,created_at";

async function publicas(admin: NonNullable<ReturnType<typeof createAdminClient>>, linhas: Linha[]) {
  const links = await linksAssinados(admin, linhas.flatMap((l) => l.arquivos));
  return linhas.map((l) => ({
    id: l.id, modelo: l.modelo, acao: l.acao, pedido: l.pedido, formato: l.formato, resolucao: l.resolucao, creditos: l.creditos, criado: l.created_at,
    imagens: l.arquivos.map((a) => links.get(a)).filter(Boolean) as string[],
  }));
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const demo = !chaveFal();
  if (!user) return resp({ logado: false, demo });
  const admin = createAdminClient();
  if (!admin) return resp({ logado: true, demo: true, saldo: 0, pedidos: [] });
  const [saldo, { data }] = await Promise.all([
    saldoStudio(admin, user.id),
    admin.from("studio_imagens").select(CAMPOS).eq("user_id", user.id).order("created_at", { ascending: false }).limit(40),
  ]);
  return resp({ logado: true, demo, saldo, pedidos: await publicas(admin, (data ?? []) as Linha[]) });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (bodyTooLarge(req, LIMITE_CORPO)) return resp({ erro: "imagem_grande" }, 413);
  const ip = clientIp(req);
  if (!hit(`studio-img:${ip}`, 20, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);

  const lido = await jsonComLimite(req, LIMITE_CORPO);
  if (lido.grande) return resp({ erro: "imagem_grande" }, 413);
  const raw: unknown = lido.dados;
  if (!isRecord(raw)) return resp({ erro: "pedido" }, 400);
  let pedido: string;
  try {
    rejectUnknownKeys(raw, CHAVES);
    pedido = str(raw.pedido, { field: "pedido", max: LIMITE_PEDIDO, min: 3 }).trim();
  } catch (err) {
    if (err instanceof ValidationError) return resp({ erro: "pedido" }, 400);
    throw err;
  }
  const lang = raw.lang === "en" ? "en" : "pt";
  const m = modeloImagem(oneOf(raw.modelo, MODELOS_IMAGEM.map((x) => x.id), "nano-banana-pro"))!;
  const formato = oneOf(raw.formato, FORMATOS_IMAGEM, "1:1") as FormatoImagem;
  const resolucao = (m.resolucoes.includes(raw.resolucao as Resolucao) ? raw.resolucao : "1K") as Resolucao;
  const quantidade = Math.min(MAX_IMAGENS_POR_PEDIDO, Math.max(1, Math.floor(Number(raw.quantidade) || 1)));
  const refs = Array.isArray(raw.referencias) ? raw.referencias : [];
  if (refs.length > MAX_REFERENCIAS || refs.some((r) => typeof r !== "string" || !IMAGEM.test(r) || r.length > LIMITE_IMAGEM_BYTES * 1.4)) {
    return resp({ erro: "imagem_invalida" }, 400);
  }
  const editar = refs.length > 0;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);
  const admin = createAdminClient();
  const creditos = creditosNoDolar(creditosDaImagem(m, quantidade, resolucao), await fatorDolar());
  if (!chaveFal() || !admin) return resp({ demo: true, creditos });

  const vered = await conferirPedido(pedido, lang);
  if (!vered.ok) return respostaBloqueio(vered);

  const id = randomUUID();
  const ref = `imagem:${id}`;
  const saldo = await gastarCreditos(admin, user.id, creditos, ref).catch((err) => {
    log.error("studio_img_debito_falhou", { err });
    return undefined;
  });
  if (saldo === undefined) return resp({ erro: "banco" }, 500);
  if (saldo === null) return resp({ erro: "sem_creditos", precisa: creditos, saldo: await saldoStudio(admin, user.id) }, 402);

  try {
    // Fotos de referência: guardadas na conta e enviadas ao fal por link assinado (curto).
    const referencias: string[] = [];
    const links: string[] = [];
    for (const [i, r] of (refs as string[]).entries()) {
      const path = await guardarImagem(admin, user.id, r, `imagens/ref-${id}-${i}`);
      if (!path) throw new Error("referencia_nao_guardada");
      referencias.push(path);
      links.push((await urlAssinada(admin, path, 3600)) ?? r);
    }
    const saida = await rodarFal<{ images?: { url: string; content_type?: string }[] }>(
      editar ? m.endpoints.editar : m.endpoints.criar,
      {
        prompt: pedido,
        num_images: quantidade,
        aspect_ratio: formato,
        output_format: "png",
        ...(m.resolucoes.length > 1 ? { resolution: resolucao } : {}),
        ...(editar ? { image_urls: links } : {}),
      },
      55,
    );
    const urls = (saida.images ?? []).map((x) => x.url).filter((u) => typeof u === "string" && u.startsWith("https://")).slice(0, quantidade);
    if (urls.length === 0) throw new Error("sem_imagem");

    // Copia para o nosso armazenamento (os links do fal expiram).
    const arquivos: string[] = [];
    for (const [i, u] of urls.entries()) {
      const r = await fetch(u, { signal: AbortSignal.timeout(20_000) });
      if (!r.ok) continue;
      const path = `${user.id}/imagens/${id}-${i}.png`;
      const { error } = await admin.storage.from(BUCKET).upload(path, Buffer.from(await r.arrayBuffer()), { contentType: "image/png", upsert: true });
      if (!error) arquivos.push(path);
    }
    if (arquivos.length === 0) throw new Error("imagem_nao_guardada");
    // Se o fal devolveu menos imagens do que o pedido, devolve a diferença.
    const usadas = creditosDaImagem(m, arquivos.length, resolucao);
    const cobradas = creditosNoDolar(usadas, await fatorDolar());

    const { data, error } = await admin
      .from("studio_imagens")
      .insert({ id, user_id: user.id, modelo: m.id, acao: editar ? "editar" : "criar", pedido, formato, resolucao, quantidade: arquivos.length, creditos: cobradas, arquivos, referencias })
      .select(CAMPOS)
      .single();
    if (error) throw error; // antes da devolução parcial: no erro, volta o valor inteiro (e só ele)
    await confirmarDebito(admin, ref);
    if (cobradas < creditos) await concederCreditos(admin, user.id, creditos - cobradas, "devolucao", `devolucao-parcial:${ref}`);
    log.info("studio_imagem_pronta", { user: user.id, modelo: m.id, n: arquivos.length, creditos: cobradas });
    const [pub] = await publicas(admin, [data as Linha]);
    return resp({ pedido: pub, saldo: await saldoStudio(admin, user.id) });
  } catch (err) {
    await concederCreditos(admin, user.id, creditos, "devolucao", `devolucao:${ref}`);
    log.error("studio_imagem_falhou", { err });
    return resp({ erro: "envio", saldo: await saldoStudio(admin, user.id) }, 502);
  }
}
