import { creditosNoDolar, fatorDolar } from "@/lib/cambio";
import { assinaturaVale } from "@/lib/plans";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, bodyTooLarge, clientIp, jsonComLimite } from "@/lib/security";
import { isRecord, str, oneOf, bool, rejectUnknownKeys, ValidationError } from "@/lib/validate";
import { chaveFal, entradaFal, entradaQuadro, entradaReformatar } from "@/lib/fal";
import {
  creditosDoVideo, creditosReformatar, escolherModeloStudio, modeloStudio, planoStudio, ENDPOINTS_FERRAMENTAS, LIMITE_IMAGEM_BYTES, LIMITE_PEDIDO,
  MODELOS_STUDIO, VERSAO_FINAL, COMBO_STUDIO, type Formato, type ModeloStudio,
} from "@/lib/studio";
import {
  CAMPOS_VIDEO, concederCreditos, confirmarDebito, contaGratis, criarTrabalho, darCreditosTeste, duracaoConfiavel, gastarCreditos, guardarImagem, linksAssinados, saldoStudio,
  urlAssinada, videosPublicos, limiteDeMarcas, type VideoLinha,
} from "@/lib/studio-servidor";
import { CAMPOS_PROJETO, projetoPublico, type Projeto } from "@/lib/studio-fluxo";
import { melhorarEConferir, duracaoValida } from "@/lib/studio-ia";
import { conferirPedido, PedidoBloqueado, respostaBloqueio } from "@/lib/studio-moderacao";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
const CHAVES = ["acao", "pedido", "modelo", "modelos", "duracao", "formato", "som", "imagem", "melhorar", "lang", "origem", "origemTipo"] as const;
const IMAGEM = /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/;
const FORMATOS: Formato[] = ["9:16", "16:9", "1:1"];

function novoCodigo() {
  const a = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from({ length: 8 }, () => a[Math.floor(Math.random() * a.length)]).join("");
}

/** Estado do Studio da conta: saldo, plano, vídeos, vídeos completos, marcas e indicação. Visitante recebe só { logado: false }. */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const demo = !chaveFal();
  if (!user) return resp({ logado: false, demo });
  const admin = createAdminClient();
  if (!admin) return resp({ logado: true, demo: true, saldo: 0, plano: null, videos: [], projetos: [], marcas: [], limiteMarcas: 0 });
  try {
    await darCreditosTeste(admin, user.id);
    // Perfil do Studio (código de indicação). Na criação, guarda quem indicou (cookie da página do Studio).
    let { data: perfil } = await admin.from("studio_perfil").select("codigo,avisar,indicado_por").eq("user_id", user.id).maybeSingle();
    if (!perfil) {
      const ind = (await cookies()).get("aura_ind")?.value?.toLowerCase();
      let indicadoPor: string | null = null;
      const nova = Date.now() - new Date(user.created_at).getTime() < 14 * 86_400_000;
      if (ind && /^[a-z0-9]{6,12}$/.test(ind) && nova) {
        const { data: dono } = await admin.from("studio_perfil").select("user_id").eq("codigo", ind).maybeSingle();
        if (dono && dono.user_id !== user.id) indicadoPor = dono.user_id;
      }
      for (let i = 0; i < 3 && !perfil; i++) {
        const { data } = await admin.from("studio_perfil").insert({ user_id: user.id, codigo: novoCodigo(), indicado_por: indicadoPor }).select("codigo,avisar,indicado_por").maybeSingle();
        perfil = data;
      }
    }
    const [saldo, gratis, { data: assin }, { data: videos }, { data: projetos }, { data: marcas }] = await Promise.all([
      saldoStudio(admin, user.id),
      contaGratis(admin, user.id),
      admin.from("studio_assinaturas").select("plano,status,current_period_end,ciclo,combo,provider_subscription_id").eq("user_id", user.id).maybeSingle(),
      admin.from("studio_videos").select(CAMPOS_VIDEO).eq("user_id", user.id).in("tipo", ["clipe", "reformatar", "edicao"]).is("projeto_id", null).order("created_at", { ascending: false }).limit(60),
      admin.from("studio_projetos").select(CAMPOS_PROJETO).eq("user_id", user.id).order("created_at", { ascending: false }).limit(30),
      admin.from("studio_marcas").select("id,nome,contato,cor,cor2,logo_path").eq("user_id", user.id).order("created_at"),
    ]);
    const ativo = assinaturaVale(assin);
    const plano = ativo && assin ? planoStudio(assin.plano) : null;
    const links = await linksAssinados(admin, [...((projetos ?? []) as Projeto[]).map((p) => p.arquivo_path), ...(marcas ?? []).map((m) => m.logo_path)]);
    return resp({
      logado: true,
      demo,
      saldo,
      gratis,
      plano: plano ? { id: plano.id, nome: assin!.combo ? COMBO_STUDIO.nome : plano.nome, renova: assin!.current_period_end, ciclo: assin!.ciclo } : null,
      limiteMarcas: await limiteDeMarcas(admin, user.id),
      videos: await videosPublicos(admin, (videos ?? []) as VideoLinha[]),
      projetos: ((projetos ?? []) as Projeto[]).map((p) => projetoPublico(p, p.arquivo_path ? links.get(p.arquivo_path) : null)),
      marcas: (marcas ?? []).map((m) => ({ id: m.id, nome: m.nome, contato: m.contato, cor: m.cor, cor2: m.cor2, logo: m.logo_path ? (links.get(m.logo_path) ?? null) : null })),
      perfil: perfil ? { codigo: perfil.codigo, avisar: perfil.avisar } : null,
    });
  } catch (err) {
    // Tabelas ainda não criadas (migração não rodou): a tela mostra o modo de demonstração.
    log.warn("studio_get_falhou", { err });
    return resp({ logado: true, demo: true, saldo: 0, plano: null, videos: [], projetos: [], marcas: [], limiteMarcas: 0, faltaBanco: true });
  }
}

/**
 * Ações com clipes. `acao`:
 * - "gerar" (padrão): um clipe. Com `modelo: "auto"`, a Aura escolhe a IA.
 * - "comparar": o mesmo pedido em 2 IAs (`modelos`), lado a lado.
 * - "versao": versão final de um rascunho (`origem`) numa IA melhor (`modelo`).
 * - "continuar": próximo trecho a partir do último quadro de um clipe (`origem`).
 * - "formato": o mesmo vídeo em outro formato (`origem` + `origemTipo` clipe|projeto + `formato`).
 */
export async function POST(req: Request) {
  const fDolar = await fatorDolar(); // dólar acima da conta: vídeos gastam mais créditos (lib/cambio.ts)
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (bodyTooLarge(req, LIMITE_IMAGEM_BYTES * 1.4 + 20_000)) return resp({ erro: "imagem_grande" }, 413);
  const ip = clientIp(req);
  if (!hit(`studio:${ip}`, 15, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);

  const lido = await jsonComLimite(req, LIMITE_IMAGEM_BYTES * 1.4 + 20_000);
  if (lido.grande) return resp({ erro: "imagem_grande" }, 413);
  const raw: unknown = lido.dados;
  if (!isRecord(raw)) return resp({ erro: "pedido" }, 400);
  try {
    rejectUnknownKeys(raw, CHAVES);
  } catch (err) {
    if (err instanceof ValidationError) return resp({ erro: "pedido" }, 400);
    throw err;
  }
  const acao = oneOf(raw.acao, ["gerar", "comparar", "versao", "continuar", "formato"] as const, "gerar");
  const lang = raw.lang === "en" ? "en" : "pt";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);
  const admin = createAdminClient();
  const demo = !chaveFal() || !admin;

  // ---------- A partir de um vídeo que já existe
  if (acao === "versao" || acao === "continuar" || acao === "formato") {
    const origem = typeof raw.origem === "string" && /^[0-9a-f-]{36}$/i.test(raw.origem) ? raw.origem : null;
    if (!origem) return resp({ erro: "pedido" }, 400);
    if (demo) return resp({ demo: true, video: videoDemo({ modelo: acao === "formato" ? "ltx-reframe" : String(raw.modelo ?? "seedance-pro"), pedido: String(raw.pedido ?? ""), duracao: 5, formato: String(raw.formato ?? "9:16"), creditos: 0 }) });

    let fonte: { url: string | null; duracao: number; formato: string; pedido: string; prompt: string | null; modelo: string; imagemPath: string | null };
    if (acao === "formato" && raw.origemTipo === "projeto") {
      const { data } = await admin!.from("studio_projetos").select(CAMPOS_PROJETO).eq("id", origem).eq("user_id", user.id).maybeSingle();
      const p = data as Projeto | null;
      if (!p || p.status !== "pronto") return resp({ erro: "nao_encontrado" }, 404);
      fonte = { url: (await urlAssinada(admin!, p.arquivo_path)) ?? p.video_url, duracao: p.roteiro.cenas.reduce((s, c) => s + c.duracao, 0) + 3, formato: p.formato, pedido: p.titulo, prompt: null, modelo: "projeto", imagemPath: null };
    } else {
      const { data } = await admin!.from("studio_videos").select(CAMPOS_VIDEO).eq("id", origem).eq("user_id", user.id).maybeSingle();
      const v = data as VideoLinha | null;
      if (!v || v.status !== "pronto") return resp({ erro: "nao_encontrado" }, 404);
      const duracao = await duracaoConfiavel(admin!, v); // vídeo do editor: duração medida no arquivo, nunca a do navegador
      if (duracao === null) return resp({ erro: "nao_encontrado" }, 404);
      fonte = { url: (await urlAssinada(admin!, v.arquivo_path)) ?? v.video_url, duracao, formato: v.formato, pedido: v.pedido, prompt: v.prompt_final, modelo: v.modelo, imagemPath: v.imagem_path };
    }
    if (!fonte.url) return resp({ erro: "nao_encontrado" }, 404);

    if (acao === "formato") {
      const formato = FORMATOS.includes(raw.formato as Formato) ? (raw.formato as Formato) : null;
      if (!formato || formato === fonte.formato) return resp({ erro: "pedido" }, 400);
      if (fonte.duracao > 60) return resp({ erro: "longo" }, 400);
      const creditos = creditosReformatar(fonte.duracao);
      return cobrarEEnviar(admin!, user.id, creditos, `formato:${randomUUID()}`, async () => [
        await criarTrabalho(admin!, {
          userId: user.id, tipo: "reformatar", modelo: "ltx-reframe", endpoint: ENDPOINTS_FERRAMENTAS.reformatar, pedido: fonte.pedido, duracao: fonte.duracao,
          formato, creditos, origemId: origem, lang, entrada: entradaReformatar(fonte.url!, formato), custoUsd: fonte.duracao * 0.1,
        }),
      ]);
    }

    const pedidoNovo = typeof raw.pedido === "string" ? raw.pedido.trim().slice(0, LIMITE_PEDIDO) : "";

    if (acao === "versao") {
      // O texto da fonte vai direto à IA de vídeo: confere sempre (a fonte pode ser um vídeo do editor, com título livre).
      const vered = await conferirPedido(fonte.prompt ?? fonte.pedido, lang);
      if (!vered.ok) return respostaBloqueio(vered);
      const escolhido = modeloStudio(String(raw.modelo ?? "")) ?? modeloStudio(VERSAO_FINAL.find((id) => id !== fonte.modelo) ?? "seedance-pro")!;
      const duracao = duracaoValida(escolhido.id, fonte.duracao);
      const formato = (escolhido.formatos.includes(fonte.formato as Formato) ? fonte.formato : escolhido.formatos[0]) as Formato;
      const som = escolhido.som && bool(raw.som, true);
      const imagem = await urlAssinada(admin!, fonte.imagemPath, 6 * 3600);
      const creditos = creditosNoDolar(creditosDoVideo(escolhido, duracao, som), fDolar);
      const gratis = await contaGratis(admin!, user.id);
      return cobrarEEnviar(admin!, user.id, creditos, `versao:${randomUUID()}`, async () => [
        await criarTrabalho(admin!, {
          userId: user.id, tipo: "clipe", modelo: escolhido.id, endpoint: imagem ? escolhido.endpoints.imagem : escolhido.endpoints.texto, pedido: fonte.pedido,
          promptFinal: fonte.prompt, duracao, formato, som, creditos, origemId: origem, comImagem: !!imagem, imagemPath: fonte.imagemPath, marcaAura: gratis, lang,
          entrada: entradaFal(escolhido, { prompt: fonte.prompt ?? fonte.pedido, duracao, formato, som, imagem }), custoUsd: (creditos * 0.1) / fDolar,
        }),
      ]);
    }

    // continuar: primeiro tira o último quadro; quando ficar pronto, o servidor gera o próximo trecho com ele.
    const m = modeloStudio(String(raw.modelo ?? "")) ?? modeloStudio(fonte.modelo) ?? modeloStudio("kling")!;
    const duracao = duracaoValida(m.id, Number(raw.duracao) || 5);
    const formato = (m.formatos.includes(fonte.formato as Formato) ? fonte.formato : m.formatos[0]) as Formato;
    const som = m.som && bool(raw.som, true);
    const creditos = creditosNoDolar(creditosDoVideo(m, duracao, som), fDolar);
    const base = pedidoNovo || (lang === "en" ? "Continue the scene naturally, same style, characters and lighting." : "Continue a cena naturalmente, com o mesmo estilo, personagens e luz.");
    const prompt = `${base}\nPrevious scene: ${fonte.prompt ?? fonte.pedido}`.slice(0, 2000);
    // Confere o texto inteiro que vai à IA de vídeo (pedido novo + cena anterior), não só o pedido novo.
    const vered = await conferirPedido(prompt, lang);
    if (!vered.ok) return respostaBloqueio(vered);
    const gratis = await contaGratis(admin!, user.id);
    return cobrarEEnviar(admin!, user.id, creditos, `continuar:${randomUUID()}`, async () => [
      await criarTrabalho(admin!, {
        userId: user.id, tipo: "clipe", modelo: m.id, endpoint: ENDPOINTS_FERRAMENTAS.quadro, pedido: pedidoNovo || base, promptFinal: prompt, duracao, formato,
        som, creditos, origemId: origem, passo: "quadro", comImagem: true, marcaAura: gratis, lang, entrada: entradaQuadro(fonte.url!), custoUsd: (creditos * 0.1) / fDolar,
      }),
    ]);
  }

  // ---------- Clipe novo (um ou dois, para comparar)
  let pedido: string;
  try {
    pedido = str(raw.pedido, { field: "pedido", min: 3, max: LIMITE_PEDIDO });
  } catch (err) {
    if (err instanceof ValidationError) return resp({ erro: "pedido" }, 400);
    throw err;
  }
  const imagem = typeof raw.imagem === "string" && raw.imagem ? raw.imagem : null;
  if (imagem && (!IMAGEM.test(imagem) || imagem.length > LIMITE_IMAGEM_BYTES * 1.37)) return resp({ erro: "imagem" }, 400);

  let modelos: ModeloStudio[];
  if (acao === "comparar") {
    const ids = Array.isArray(raw.modelos) ? raw.modelos.map(String) : [];
    modelos = [...new Set(ids)].map((id) => modeloStudio(id)).filter((m): m is ModeloStudio => !!m).slice(0, 2);
    if (modelos.length !== 2) return resp({ erro: "pedido" }, 400);
  } else {
    const pedidoModelo = oneOf(raw.modelo, ["auto", ...MODELOS_STUDIO.map((m) => m.id)] as const, "auto");
    modelos = [modeloStudio(pedidoModelo === "auto" ? escolherModeloStudio(pedido, !!imagem) : pedidoModelo)!];
  }
  const formatoPedido = FORMATOS.includes(raw.formato as Formato) ? (raw.formato as Formato) : "9:16";
  const planos = modelos.map((m) => {
    const duracao = duracaoValida(m.id, Number(raw.duracao) || m.duracoes[0]);
    const formato = (m.formatos.includes(formatoPedido) ? formatoPedido : m.formatos[0]) as Formato;
    const som = m.som && bool(raw.som, true);
    return { m, duracao, formato, som, creditos: creditosNoDolar(creditosDoVideo(m, duracao, som), fDolar) };
  });
  const total = planos.reduce((s, p) => s + p.creditos, 0);

  if (demo) {
    const grupo = planos.length > 1 ? `demo-${Date.now()}` : null;
    const vs = planos.map((p, i) => videoDemo({ modelo: p.m.id, pedido, duracao: p.duracao, formato: p.formato, creditos: p.creditos, grupo, i, comImagem: !!imagem }));
    return resp({ demo: true, video: vs[0], videos: vs });
  }

  const vered = await conferirPedido(pedido, lang);
  if (!vered.ok) return respostaBloqueio(vered);

  const grupo = planos.length > 1 ? randomUUID() : null;
  const ref = grupo ? `comparar:${grupo}` : `video:${randomUUID()}`;
  return cobrarEEnviar(admin!, user.id, total, ref, async () => {
    const id0 = randomUUID();
    // O texto reescrito pela equipe de IAs também é conferido (lança PedidoBloqueado: os créditos voltam).
    const prompt = bool(raw.melhorar, true) ? await melhorarEConferir(pedido, !!imagem, planos.length === 1 ? planos[0].m.id : undefined, lang) : pedido;
    const imagemPath = imagem ? await guardarImagem(admin!, user.id, imagem, `fotos/${id0}`) : null;
    const imagemUrl = imagemPath ? ((await urlAssinada(admin!, imagemPath, 6 * 3600)) ?? imagem) : imagem;
    const gratis = await contaGratis(admin!, user.id);
    return Promise.all(
      planos.map((p, i) =>
        criarTrabalho(admin!, {
          id: i === 0 ? id0 : undefined, userId: user.id, tipo: "clipe", modelo: p.m.id, endpoint: imagem ? p.m.endpoints.imagem : p.m.endpoints.texto, pedido,
          promptFinal: prompt, duracao: p.duracao, formato: p.formato, som: p.som, creditos: p.creditos, grupo, comImagem: !!imagem, imagemPath, marcaAura: gratis, lang,
          entrada: entradaFal(p.m, { prompt, duracao: p.duracao, formato: p.formato, som: p.som, imagem: imagemUrl }), custoUsd: p.creditos * 0.1,
        }),
      ),
    );
  });
}

/** Debita (atômico), cria os trabalhos e responde. Sem créditos: 402. Erro ao criar: devolve o débito. */
async function cobrarEEnviar(admin: NonNullable<ReturnType<typeof createAdminClient>>, userId: string, creditos: number, ref: string, criar: () => Promise<VideoLinha[]>) {
  const saldo = await gastarCreditos(admin, userId, creditos, ref).catch((err) => {
    log.error("studio_debito_falhou", { err });
    return undefined;
  });
  if (saldo === undefined) return resp({ erro: "banco" }, 500);
  if (saldo === null) return resp({ erro: "sem_creditos", precisa: creditos, saldo: await saldoStudio(admin, userId) }, 402);
  try {
    const vs = await criar();
    await confirmarDebito(admin, ref);
    log.info("studio_enviado", { user: userId, ref, creditos });
    const publicos = await videosPublicos(admin, vs);
    return resp({ video: publicos[0], videos: publicos, saldo: await saldoStudio(admin, userId), erro: vs.some((v) => v.status === "erro") ? "envio" : undefined });
  } catch (err) {
    await concederCreditos(admin, userId, creditos, "devolucao", `devolucao:${ref}`);
    if (err instanceof PedidoBloqueado) return respostaBloqueio(err);
    log.error("studio_criar_falhou", { err });
    return resp({ erro: "envio", saldo: await saldoStudio(admin, userId) }, 502);
  }
}

function videoDemo(p: { modelo: string; pedido: string; duracao: number; formato: string; creditos: number; grupo?: string | null; i?: number; comImagem?: boolean }) {
  return {
    id: `demo-${Date.now()}-${p.i ?? 0}`, modelo: p.modelo, pedido: p.pedido, duracao: p.duracao, formato: p.formato, som: false, creditos: p.creditos,
    status: "demo", video: null, erro: null, criado: new Date().toISOString(), comImagem: !!p.comImagem, grupo: p.grupo ?? null, origem: null, tipo: "clipe", guardado: false,
  };
}
