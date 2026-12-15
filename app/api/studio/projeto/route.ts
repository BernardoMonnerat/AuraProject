import { creditosNoDolar, fatorDolar } from "@/lib/cambio";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, bodyTooLarge, clientIp, jsonComLimite } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { chaveFal, entradaFal, entradaMusica, entradaNarracao } from "@/lib/fal";
import {
  creditosDoVideo, creditosProjeto, modeloDaOcasiao, modeloStudio, somDaCena, CENAS_MAX, CENAS_MIN, EXTRAS_STUDIO, LIMITE_IMAGEM_BYTES, OCASIOES,
  VOZES_NARRACAO, type ExtrasProjeto, type Formato, type ModeloStudioId, type OcasiaoId, type VozId,
} from "@/lib/studio";
import {
  CAMPOS_VIDEO, concederCreditos, confirmarDebito, contaGratis, criarTrabalho, duracaoConfiavel, gastarCreditos, guardarImagem, saldoStudio, urlAssinada, type VideoLinha,
} from "@/lib/studio-servidor";
import { avancarProjeto, CAMPOS_PROJETO, projetoPublico, type CenaSalva, type Projeto } from "@/lib/studio-fluxo";
import { duracaoValida, melhorarEConferir } from "@/lib/studio-ia";
import { conferirPedido, PedidoBloqueado, respostaBloqueio } from "@/lib/studio-moderacao";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
const IMAGEM = /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/;
const FORMATOS: Formato[] = ["9:16", "16:9", "1:1"];
const OCASIOES_CENA = OCASIOES.filter((o) => o.id !== "auto").map((o) => o.id);
/** Acabamento só em vídeos de até 3 min: legenda e mistura de som custam no fal pelo tamanho do vídeo, e o preço aqui é fixo. */
const ACABAMENTO_MAX_S = 180;
const texto = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/**
 * Cria um vídeo completo e cobra tudo de uma vez. Duas formas:
 * - roteiro: { titulo, formato, cenas: [{ocasiao, pedido, duracao, usaFoto}], foto?, extras, marcaId?, melhorar, lang }
 * - acabamento de um clipe pronto: { acabamento: <id do clipe>, extras, marcaId?, lang }
 */
export async function POST(req: Request) {
  const fDolar = await fatorDolar(); // dólar acima da conta: vídeos gastam mais créditos (lib/cambio.ts)
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (bodyTooLarge(req, LIMITE_IMAGEM_BYTES * 1.4 + 40_000)) return resp({ erro: "imagem_grande" }, 413);
  if (!hit(`studio-projeto:${clientIp(req)}`, 8, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const lido = await jsonComLimite(req, LIMITE_IMAGEM_BYTES * 1.4 + 40_000);
  if (lido.grande) return resp({ erro: "imagem_grande" }, 413);
  const raw: unknown = lido.dados;
  if (!isRecord(raw)) return resp({ erro: "pedido" }, 400);
  const lang = raw.lang === "en" ? "en" : "pt";

  // Extras
  const ex = isRecord(raw.extras) ? raw.extras : {};
  const extras: ExtrasProjeto = {
    legenda: ex.legenda === true,
    narracao: texto(ex.narracao, EXTRAS_STUDIO.narracao.maxCaracteres),
    voz: (VOZES_NARRACAO.some((v) => v.id === ex.voz) ? ex.voz : VOZES_NARRACAO[0].id) as VozId,
    musica: texto(ex.musica, 200),
    telaFinal: ex.telaFinal === true,
  };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);
  const admin = createAdminClient();
  const demo = !chaveFal() || !admin;

  // Cenas: novas (roteiro) ou o clipe pronto (acabamento).
  let titulo: string;
  let formato: Formato;
  const cenasNovas: { ocasiao: OcasiaoId; modelo: ModeloStudioId; pedido: string; duracao: number; usaFoto: boolean }[] = [];
  let clipePronto: VideoLinha | null = null;
  if (typeof raw.acabamento === "string") {
    if (!/^[0-9a-f-]{36}$/i.test(raw.acabamento)) return resp({ erro: "pedido" }, 400);
    if (!extras.legenda && !extras.narracao && !extras.musica && !extras.telaFinal) return resp({ erro: "pedido" }, 400);
    if (demo) return resp({ demo: true });
    const { data } = await admin!.from("studio_videos").select(CAMPOS_VIDEO).eq("id", raw.acabamento).eq("user_id", user.id).maybeSingle();
    clipePronto = data as VideoLinha | null;
    if (!clipePronto || clipePronto.status !== "pronto") return resp({ erro: "nao_encontrado" }, 404);
    const duracaoClipe = await duracaoConfiavel(admin!, clipePronto); // vídeo do editor: medida no arquivo
    if (duracaoClipe === null) return resp({ erro: "nao_encontrado" }, 404);
    clipePronto = { ...clipePronto, duracao: duracaoClipe };
    if (clipePronto.duracao > ACABAMENTO_MAX_S) return resp({ erro: "longo_acabamento" }, 400);
    titulo = clipePronto.pedido.slice(0, 60);
    formato = clipePronto.formato as Formato;
  } else {
    const lista = Array.isArray(raw.cenas) ? raw.cenas : [];
    if (lista.length < CENAS_MIN || lista.length > CENAS_MAX) return resp({ erro: "cenas" }, 400);
    // Mesmo limite da foto do clipe (studio/route.ts): confere o tamanho do texto da imagem, não só o cabeçalho do pedido.
    if (typeof raw.foto === "string" && raw.foto.length > LIMITE_IMAGEM_BYTES * 1.37) return resp({ erro: "imagem_grande" }, 413);
    const temFoto = typeof raw.foto === "string" && IMAGEM.test(raw.foto);
    for (const c of lista) {
      if (!isRecord(c)) return resp({ erro: "cenas" }, 400);
      const pedido = texto(c.pedido, 600);
      if (!pedido || pedido.length < 5) return resp({ erro: "cenas" }, 400);
      const ocasiao = (OCASIOES_CENA.includes(c.ocasiao as OcasiaoId) ? c.ocasiao : "reels") as OcasiaoId;
      const usaFoto = temFoto && c.usaFoto === true;
      const modelo = modeloStudio(String(c.modelo ?? ""))?.id ?? modeloDaOcasiao(ocasiao, usaFoto);
      cenasNovas.push({ ocasiao, modelo, pedido, duracao: duracaoValida(modelo, Number(c.duracao) || 5), usaFoto });
    }
    titulo = texto(raw.titulo, 60) ?? cenasNovas[0].pedido.slice(0, 60);
    formato = FORMATOS.includes(raw.formato as Formato) ? (raw.formato as Formato) : "9:16";
  }
  if (cenasNovas.some((c) => c.ocasiao === "fala")) {
    // Cena com fala: a voz da própria cena vale; narração e música por cima atrapalhariam.
    extras.narracao = null;
    extras.musica = null;
  }
  const creditos = creditosNoDolar(creditosProjeto(cenasNovas, extras, clipePronto ? 1 : 0), fDolar);

  if (demo) {
    return resp({
      demo: true,
      projeto: { id: `demo-${Date.now()}`, titulo, formato, status: "demo", etapa: "cenas", criado: new Date().toISOString(), creditos, video: null, erro: null, avisos: [], cenas: cenasNovas.length, duracao: cenasNovas.reduce((s, c) => s + c.duracao, 0), extras, guardado: false },
    });
  }

  // Marca (kit) da própria conta
  let marcaId: string | null = null;
  if (typeof raw.marcaId === "string" && /^[0-9a-f-]{36}$/i.test(raw.marcaId)) {
    const { data: m } = await admin!.from("studio_marcas").select("id").eq("id", raw.marcaId).eq("user_id", user.id).maybeSingle();
    marcaId = m?.id ?? null;
  }
  if (!marcaId) extras.telaFinal = false;

  // Nada de conteúdo proibido, antes de cobrar.
  const tudo = [titulo, ...cenasNovas.map((c) => c.pedido), extras.narracao ?? "", extras.musica ?? ""].join("\n");
  const vered = await conferirPedido(tudo, lang);
  if (!vered.ok) return respostaBloqueio(vered);

  const id = randomUUID();
  const saldo = await gastarCreditos(admin!, user.id, creditos, `projeto:${id}`).catch(() => undefined);
  if (saldo === undefined) return resp({ erro: "banco" }, 500);
  if (saldo === null) return resp({ erro: "sem_creditos", precisa: creditos, saldo: await saldoStudio(admin!, user.id) }, 402);

  try {
    const gratis = await contaGratis(admin!, user.id);
    const cenas: CenaSalva[] = clipePronto
      ? [{ ocasiao: "auto", modelo: clipePronto.modelo as CenaSalva["modelo"], pedido: clipePronto.pedido, duracao: clipePronto.duracao, usaFoto: false, videoId: clipePronto.id }]
      : cenasNovas.map((c) => ({ ...c, modelo: c.modelo as CenaSalva["modelo"], videoId: randomUUID() }));
    const foto = !clipePronto && typeof raw.foto === "string" && IMAGEM.test(raw.foto) && raw.foto.length <= LIMITE_IMAGEM_BYTES * 1.37 ? raw.foto : null;
    // Equipe de IAs reescreve cada cena; o texto reescrito também passa pela moderação (antes de criar o projeto e enviar ao fal).
    const melhorar = raw.melhorar !== false;
    const prompts = clipePronto ? [] : await Promise.all(cenasNovas.map((c) => (melhorar ? melhorarEConferir(c.pedido, c.usaFoto && !!foto, c.modelo, lang) : c.pedido)));
    const { data: novo, error } = await admin!
      .from("studio_projetos")
      .insert({ id, user_id: user.id, titulo, formato, roteiro: { cenas }, extras, marca_id: marcaId, marca_aura: gratis, lang, creditos, status: "gerando", etapa: "cenas" })
      .select(CAMPOS_PROJETO)
      .single();
    if (error || !novo) throw error ?? new Error("insert_projeto");

    const fotoPath = foto ? await guardarImagem(admin!, user.id, foto, `fotos/projeto-${id}`) : null;
    const fotoUrl = fotoPath ? ((await urlAssinada(admin!, fotoPath, 6 * 3600)) ?? foto) : foto;
    const segundos = cenas.reduce((s, c) => s + c.duracao, 0);
    const base = { userId: user.id, projetoId: id, lang, formato };

    await Promise.all([
      ...(clipePronto ? [] : cenasNovas.map(async (c, i) => {
        const m = modeloStudio(c.modelo)!;
        const som = somDaCena(m, extras);
        const imagem = c.usaFoto ? fotoUrl : null;
        const prompt = prompts[i];
        return criarTrabalho(admin!, {
          ...base, id: cenas[i].videoId, tipo: "clipe", modelo: m.id, endpoint: imagem ? m.endpoints.imagem : m.endpoints.texto, pedido: c.pedido, promptFinal: prompt,
          duracao: c.duracao, som, creditos: creditosNoDolar(creditosDoVideo(m, c.duracao, som), fDolar), passo: `cena-${i + 1}`, comImagem: !!imagem, imagemPath: imagem ? fotoPath : null,
          entrada: entradaFal(m, { prompt, duracao: c.duracao, formato, som, imagem }), custoUsd: creditosDoVideo(m, c.duracao, som) * 0.1,
        });
      })),
      extras.narracao
        ? criarTrabalho(admin!, { ...base, tipo: "narracao", modelo: "minimax-speech", endpoint: EXTRAS_STUDIO.narracao.endpoint, pedido: extras.narracao, duracao: segundos, passo: "narracao", creditos: EXTRAS_STUDIO.narracao.creditos, entrada: entradaNarracao(extras.narracao, extras.voz, lang), custoUsd: 0.06 })
        : null,
      extras.musica
        ? criarTrabalho(admin!, { ...base, tipo: "musica", modelo: "stable-audio", endpoint: EXTRAS_STUDIO.musica.endpoint, pedido: extras.musica, duracao: segundos, passo: "musica", creditos: EXTRAS_STUDIO.musica.creditos, entrada: entradaMusica(extras.musica, segundos + 3), custoUsd: 0.2 })
        : null,
    ]);
    await confirmarDebito(admin!, `projeto:${id}`);
    log.info("studio_projeto_criado", { user: user.id, projeto: id, cenas: cenas.length, creditos });
    // Acabamento de clipe pronto: já pode montar.
    const p = clipePronto ? await avancarProjeto(admin!, novo as Projeto) : (novo as Projeto);
    return resp({ projeto: projetoPublico(p), saldo: await saldoStudio(admin!, user.id) });
  } catch (err) {
    await concederCreditos(admin!, user.id, creditos, "devolucao", `devolucao:projeto:${id}`);
    if (err instanceof PedidoBloqueado) return respostaBloqueio(err); // barrado antes de criar o projeto
    log.error("studio_projeto_falhou_ao_criar", { err });
    await admin!.from("studio_projetos").update({ status: "erro", erro: "criar" }).eq("id", id).eq("user_id", user.id);
    return resp({ erro: "envio", saldo: await saldoStudio(admin!, user.id) }, 502);
  }
}
