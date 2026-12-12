import { createClient } from "@/lib/supabase/server";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, clientIp, jsonComLimite } from "@/lib/security";
import { isRecord, str, ValidationError } from "@/lib/validate";
import { montarRoteiro, type RoteiroIA } from "@/lib/studio-ia";
import { conferirPedido, respostaBloqueio } from "@/lib/studio-moderacao";
import { modeloDaOcasiao } from "@/lib/studio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60; // roteiro + revisão da equipe de IAs

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });

/** Monta o roteiro do vídeo completo a partir do objetivo. Não gasta créditos (a pessoa revisa antes de gerar). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (!hit(`studio-roteiro:${clientIp(req)}`, 12, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const lido = await jsonComLimite(req, 50_000);
  if (lido.grande) return resp({ erro: "pedido" }, 413);
  const raw: unknown = lido.dados;
  if (!isRecord(raw)) return resp({ erro: "pedido" }, 400);
  let objetivo: string;
  try {
    objetivo = str(raw.objetivo, { field: "objetivo", min: 5, max: 800 });
  } catch (err) {
    if (err instanceof ValidationError) return resp({ erro: "pedido" }, 400);
    throw err;
  }
  const lang = raw.lang === "en" ? "en" : "pt";
  const temFoto = raw.temFoto === true;
  const segundos = raw.segundos === 30 ? 30 : 15;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);

  const vered = await conferirPedido(objetivo, lang);
  if (!vered.ok) return respostaBloqueio(vered);

  const r = (await montarRoteiro({ objetivo, temFoto, lang, segundos })) ?? roteiroSimples(objetivo, temFoto, lang);
  return resp({ roteiro: r });
}

/** Sem a IA de texto (ou se ela falhar): um roteiro básico de 3 cenas que a pessoa edita. */
function roteiroSimples(objetivo: string, temFoto: boolean, lang: "pt" | "en"): RoteiroIA {
  const en = lang === "en";
  const cena = (ocasiao: "reels" | "produto" | "cinema", pedido: string, usaFoto = false) => ({ ocasiao, modelo: modeloDaOcasiao(ocasiao, usaFoto), pedido, duracao: 5, usaFoto });
  return {
    titulo: objetivo.slice(0, 60),
    cenas: [
      cena("reels", en ? `Eye-catching opening shot about: ${objetivo}. Fast camera move, bright light.` : `Abertura que chama atenção sobre: ${objetivo}. Câmera rápida, luz forte.`),
      cena("produto", en ? `Close-up of the product or service, slow rotation, clean studio light. ${objetivo}` : `Close do produto ou serviço, girando devagar, luz de estúdio limpa. ${objetivo}`, temFoto),
      cena("cinema", en ? `Happy customer enjoying the result, warm light, slow push-in.` : `Cliente feliz aproveitando o resultado, luz quente, câmera se aproximando devagar.`),
    ],
    narracao: null,
    musica: "upbeat modern pop, warm and positive",
  };
}
