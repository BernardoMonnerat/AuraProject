import { randomUUID } from "node:crypto";
import { assinaturaVale } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sameOrigin, isJson, bodyTooLarge, jsonComLimite } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { planoStudio } from "@/lib/studio";
import { BUCKET, guardarImagem } from "@/lib/studio-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
const COR = /^#[0-9A-Fa-f]{6}$/;
const IMAGEM = /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/;

async function conta() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  return { user, admin: createAdminClient() };
}

/** Cria um kit de marca (nome, contato, cores e logo). Quantos dá para ter depende do plano do Studio. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (bodyTooLarge(req, 1_500_000)) return resp({ erro: "imagem_grande" }, 413);
  const lido = await jsonComLimite(req, 1_500_000);
  if (lido.grande) return resp({ erro: "imagem_grande" }, 413);
  const raw: unknown = lido.dados;
  if (!isRecord(raw)) return resp({ erro: "pedido" }, 400);
  const nome = typeof raw.nome === "string" ? raw.nome.trim().slice(0, 60) : "";
  if (!nome) return resp({ erro: "nome" }, 400);
  const contato = typeof raw.contato === "string" ? raw.contato.trim().slice(0, 80) : "";
  const cor = typeof raw.cor === "string" && COR.test(raw.cor) ? raw.cor : "#2563EB";
  const cor2 = typeof raw.cor2 === "string" && COR.test(raw.cor2) ? raw.cor2 : "#0B1430";
  const logo = typeof raw.logo === "string" && IMAGEM.test(raw.logo) && raw.logo.length < 1_400_000 ? raw.logo : null;

  const { user, admin } = await conta();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!admin) return resp({ erro: "banco" }, 500);
  const [{ data: assin }, { count }] = await Promise.all([
    admin.from("studio_assinaturas").select("plano,status,current_period_end,provider_subscription_id").eq("user_id", user.id).maybeSingle(),
    admin.from("studio_marcas").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);
  const ativo = assinaturaVale(assin);
  const limite = ativo && assin ? (planoStudio(assin.plano)?.marcas ?? 0) : 0;
  if ((count ?? 0) >= limite) return resp({ erro: "limite_marcas", limite }, 403);

  const id = randomUUID();
  const logoPath = logo ? await guardarImagem(admin, user.id, logo, `marcas/${id}`) : null;
  const { error } = await admin.from("studio_marcas").insert({ id, user_id: user.id, nome, contato: contato || null, cor, cor2, logo_path: logoPath });
  if (error) return resp({ erro: "banco" }, 500);
  return resp({ ok: true, id });
}

/** Apaga um kit de marca (e o logo guardado). */
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return resp({ erro: "id" }, 400);
  const { user, admin } = await conta();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!admin) return resp({ erro: "banco" }, 500);
  const { data } = await admin.from("studio_marcas").delete().eq("id", id).eq("user_id", user.id).select("logo_path").maybeSingle();
  if (data?.logo_path) await admin.storage.from(BUCKET).remove([data.logo_path]);
  return resp({ ok: true });
}
