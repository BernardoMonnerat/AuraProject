import { createClient } from "@/lib/supabase/server";
import { extrairTexto, ArquivoErro, MAX_BYTES } from "@/lib/arquivos";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, clientIp, lerCorpo } from "@/lib/security";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Recebe um arquivo (multipart, campo "arquivo") e devolve só o texto, para o chat enviar junto da pergunta.
 * Precisa de conta (visitante vê o convite para criar conta). Sem custo de IA aqui.
 */
export async function POST(req: Request) {
  const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  const tam = Number(req.headers.get("content-length") ?? 0);
  if (tam > MAX_BYTES + 100_000) return resp({ erro: "grande" }, 413);
  const tipoCorpo = req.headers.get("content-type") ?? "";
  if (!tipoCorpo.toLowerCase().startsWith("multipart/form-data")) return resp({ erro: "vazio" }, 400);
  if (!hit(`arquivo:${clientIp(req)}`, 20, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);

  try {
    // Lê o corpo contando os bytes (sem Content-Length, um envio "chunked" passaria do limite no formData()).
    const corpo = await lerCorpo(req, MAX_BYTES + 100_000);
    if (!corpo) return resp({ erro: "grande" }, 413);
    const form = await new Response(corpo, { headers: { "content-type": tipoCorpo } }).formData();
    const f = form.get("arquivo");
    if (!(f instanceof File)) return resp({ erro: "vazio" }, 400);
    const nome = f.name.replace(/[^\p{L}\p{N} ._()-]/gu, "_").slice(0, 120) || "arquivo";
    const { texto, cortado } = await extrairTexto(nome, Buffer.from(await f.arrayBuffer()));
    return resp({ nome, texto, cortado, caracteres: texto.length });
  } catch (err) {
    if (err instanceof ArquivoErro) return resp({ erro: err.codigo }, err.codigo === "grande" || err.codigo === "descompactado" ? 413 : 400);
    log.error("arquivo_falhou", { err });
    return resp({ erro: "ilegivel" }, 400);
  }
}
