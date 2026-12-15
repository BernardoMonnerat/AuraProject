/**
 * Guarda da API administrativa (app/api/admin/v1), chamada só pelo servidor da admin da Koda.
 *
 * - Chave no cabeçalho `Authorization: Bearer aak_...`. O ambiente guarda só o SHA-256 de cada chave, com um id:
 *   AURA_ADMIN_CHAVES="<id>:<sha256 hex>[,<id>:<sha256 hex>]" (até 3, para a rotação). Sem a variável: 503.
 * - Chave errada: 401, e 10 por minuto por IP (na memória) antes de virar 429.
 * - Toda chamada aceita vira uma linha em admin_auditoria (admin_api_abrir/admin_api_fechar). O limite por chave
 *   é contado lá, no banco: vale para todas as instâncias da Vercel.
 * - Ações exigem Idempotency-Key (8 a 80), X-Koda-Operador (até 120) e corpo JSON até 4 KB com `motivo` (5 a 300).
 *   A mesma Idempotency-Key devolve a primeira resposta, marcada `repetida`, sem refazer a ação.
 *
 * Respostas: `{ dados }` ou `{ erro: { codigo, mensagem } }`, sempre com Cache-Control: no-store. Ver docs/API-ADMIN.md.
 */
import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, lerJson } from "@/lib/security";
import { hit } from "@/lib/ratelimit";
import { log } from "@/lib/log";
import { isRecord, uuidOrNull } from "@/lib/validate";

export class ErroAdmin extends Error {
  /** `detalhe`: só nas ações, vai junto do código no resultado da auditoria (ex.: as assinaturas já canceladas). Nunca na resposta. */
  constructor(
    public status: number,
    public codigo: string,
    mensagem: string,
    public detalhe?: Record<string, unknown>,
  ) {
    super(mensagem);
    this.name = "ErroAdmin";
  }
}

export type Contexto = { admin: SupabaseClient; auditoria: number; chaveId: string; operador: string | null; url: URL };
type Parametros = { params: Promise<Record<string, string>> };
type NomeAcao = "vencimento" | "creditos" | "cancelar-cartao";

const PREFIXO_ROTA = "/api/admin/v1";
const MAX_CHAVES = 3;
const MAX_CORPO = 4 * 1024;
const LIMITES_PADRAO = { leiturasMin: 120, acoesHora: 20, acoesDia: 100 };
const ERRADAS_POR_MINUTO = 10;

// ---------------------------------------------------------------- respostas

function responder(status: number, corpo: unknown, cabecalhos: Record<string, string> = {}): Response {
  return Response.json(corpo, { status, headers: { "Cache-Control": "no-store", ...cabecalhos } });
}

function erro(status: number, codigo: string, mensagem: string, cabecalhos: Record<string, string> = {}): Response {
  return responder(status, { erro: { codigo, mensagem } }, cabecalhos);
}

const naoConfigurado = () => erro(503, "nao_configurado", "A API administrativa não está configurada nesta Aura.");
const interno = () => erro(500, "interno", "Erro interno na Aura. Tente de novo em instantes.");
const limite = (segundos: number) =>
  erro(429, "limite", `Muitas chamadas. Tente de novo em ${segundos} s.`, { "Retry-After": String(Math.max(1, Math.ceil(segundos))) });

// ---------------------------------------------------------------- chaves e limites (do ambiente)

type Chave = { id: string; hash: Buffer };
let chavesLidas: { fonte: string; chaves: Chave[] } | null = null;

/**
 * Lê AURA_ADMIN_CHAVES uma vez por valor da variável (o resultado fica guardado enquanto ela não muda).
 * Entrada inválida é ignorada com um alerta que diz só a posição (1, 2, 3...) e o motivo: nada da entrada vai
 * para o log, porque quem cola a chave em claro no lugar errado (ex.: AURA_ADMIN_CHAVES=aak_...) não pode vazá-la.
 */
function chavesDoAmbiente(): Chave[] {
  const fonte = process.env.AURA_ADMIN_CHAVES ?? "";
  if (chavesLidas?.fonte === fonte) return chavesLidas.chaves;
  const chaves: Chave[] = [];
  const entradas = fonte.split(",").map((e) => e.trim()).filter(Boolean);
  entradas.forEach((entrada, n) => {
    const i = entrada.indexOf(":");
    const id = (i < 0 ? entrada : entrada.slice(0, i)).trim();
    const hash = i < 0 ? "" : entrada.slice(i + 1).trim().toLowerCase();
    const motivo = !/^[a-z0-9-]{1,40}$/.test(id)
      ? "id inválido"
      : !/^[0-9a-f]{64}$/.test(hash)
        ? "hash não é SHA-256 em hexadecimal"
        : chaves.some((c) => c.id === id)
          ? "id repetido"
          : chaves.length >= MAX_CHAVES
            ? `mais de ${MAX_CHAVES} chaves`
            : null;
    if (motivo) log.alert("admin_chave_invalida", { posicao: n + 1, motivo });
    else chaves.push({ id, hash: Buffer.from(hash, "hex") });
  });
  chavesLidas = { fonte, chaves };
  return chaves;
}

function inteiroPositivo(valor: string | undefined, padrao: number): number {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : padrao;
}

function limites() {
  return {
    leiturasMin: inteiroPositivo(process.env.AURA_ADMIN_LIMITE_LEITURAS_MIN, LIMITES_PADRAO.leiturasMin),
    acoesHora: inteiroPositivo(process.env.AURA_ADMIN_LIMITE_ACOES_HORA, LIMITES_PADRAO.acoesHora),
    acoesDia: inteiroPositivo(process.env.AURA_ADMIN_LIMITE_ACOES_DIA, LIMITES_PADRAO.acoesDia),
  };
}

/** Id da chave que veio no Bearer, ou null. Compara o SHA-256 com todos os hashes, sem parar no primeiro. */
function conferirChave(req: Request, chaves: Chave[]): string | null {
  const m = /^Bearer\s+(\S{1,200})$/i.exec((req.headers.get("authorization") ?? "").trim());
  if (!m) return null;
  const recebida = createHash("sha256").update(m[1], "utf8").digest();
  let achada: string | null = null;
  for (const c of chaves) if (timingSafeEqual(recebida, c.hash) && achada === null) achada = c.id;
  return achada;
}

// ---------------------------------------------------------------- auditoria

type Abertura =
  | { id: number; repetida?: undefined }
  | { id: number; repetida: true; status: number; resultado: unknown }
  | { limite: true; espera_s: number }
  | { em_andamento: true }
  | { conflito: true };

async function fechar(admin: SupabaseClient, id: number, status: number, resultado: unknown): Promise<boolean> {
  try {
    const { error } = await admin.rpc("admin_api_fechar", { p_id: id, p_status: status, p_resultado: resultado ?? null });
    return !error;
  } catch {
    return false;
  }
}

const textoCabecalho = (req: Request, nome: string) => (req.headers.get(nome) ?? "").trim();

// ---------------------------------------------------------------- o fluxo comum

type Pedido = {
  tipo: "leitura" | "acao";
  acao: NomeAcao | null;
  alvo: string | null;
  pedido: unknown;
  idem: string | null;
  operador: string | null;
};

/**
 * Ordem: configuração (503) → chave (401/429) → preparar (400) → admin_api_abrir (limite, repetida, conflito)
 * → fazer → admin_api_fechar. `preparar` só lê o pedido; nada é gravado antes da chave e da validação passarem.
 */
async function executar(
  req: Request,
  p: Parametros,
  preparar: (url: URL, params: Record<string, string>) => Promise<Pedido>,
  fazer: (c: Contexto, params: Record<string, string>) => Promise<unknown>,
  responderSucesso: (auditoria: number, resultado: unknown, repetida: boolean) => unknown,
): Promise<Response> {
  const chaves = chavesDoAmbiente();
  if (!chaves.length) return naoConfigurado();
  let admin: SupabaseClient | null;
  try {
    admin = createAdminClient();
  } catch {
    admin = null;
  }
  if (!admin) return naoConfigurado();

  const chaveId = conferirChave(req, chaves);
  if (!chaveId) {
    const ip = clientIp(req);
    const r = hit("admin-chave:" + ip, ERRADAS_POR_MINUTO, 60_000);
    log.security("admin_chave_recusada", { ip });
    if (!r.ok) return limite(r.retryAfterSec);
    return erro(401, "nao_autorizado", "Chave da API administrativa ausente ou inválida.");
  }

  const url = new URL(req.url);
  const rota = (url.pathname.startsWith(PREFIXO_ROTA) ? url.pathname.slice(PREFIXO_ROTA.length) : url.pathname).slice(0, 200) || "/";
  let params: Record<string, string> = {};
  let pedido: Pedido;
  try {
    params = (await p?.params) ?? {};
    pedido = await preparar(url, params);
  } catch (e) {
    if (e instanceof ErroAdmin) {
      // Recusado antes da auditoria (sem Idempotency-Key, sem operador, corpo ou motivo inválido): fica só no log, sem o corpo.
      log.warn("admin_pedido_recusado", { chave: chaveId, rota, codigo: e.codigo });
      return erro(e.status, e.codigo, e.message);
    }
    log.error("admin_api_falhou", { rota, err: e });
    return interno();
  }

  const lim = limites();
  let aberta: Abertura;
  try {
    const { data, error } = await admin.rpc("admin_api_abrir", {
      p_chave: chaveId,
      p_operador: pedido.operador,
      p_tipo: pedido.tipo,
      p_rota: rota,
      p_acao: pedido.acao,
      p_alvo: pedido.alvo,
      p_pedido: pedido.pedido ?? null,
      p_ip: clientIp(req).slice(0, 64),
      p_idem: pedido.idem,
      p_lim_leituras_min: lim.leiturasMin,
      p_lim_acoes_hora: lim.acoesHora,
      p_lim_acoes_dia: lim.acoesDia,
    });
    if (error || !isRecord(data)) throw new Error(error?.message ?? "resposta vazia de admin_api_abrir");
    aberta = data as Abertura;
  } catch (e) {
    log.error("admin_api_falhou", { rota, etapa: "abrir", err: e });
    return interno();
  }

  if ("limite" in aberta) {
    log.security("admin_limite", { chave: chaveId, tipo: pedido.tipo });
    return limite(Number(aberta.espera_s) || 60);
  }
  if ("conflito" in aberta) return erro(409, "conflito", "Esta chave de idempotência já foi usada em outra ação.");
  if ("em_andamento" in aberta) return erro(409, "em_andamento", "Esta ação ainda está sendo feita. Aguarde um minuto e confira a ficha.");
  if (aberta.repetida) return responder(aberta.status, { dados: responderSucesso(aberta.id, aberta.resultado, true) });

  const auditoria = aberta.id;
  const contexto: Contexto = { admin, auditoria, chaveId, operador: pedido.operador, url };
  const ehAcao = pedido.tipo === "acao";
  try {
    const resultado = await fazer(contexto, params);
    if (!(await fechar(admin, auditoria, 200, ehAcao ? resultado : null))) log.alert("admin_auditoria_nao_fechada", { auditoria });
    return responder(200, { dados: responderSucesso(auditoria, resultado, false) });
  } catch (e) {
    if (e instanceof ErroAdmin) {
      if (!(await fechar(admin, auditoria, e.status, ehAcao ? { ...e.detalhe, erro: e.codigo } : null))) log.alert("admin_auditoria_nao_fechada", { auditoria });
      return erro(e.status, e.codigo, e.message);
    }
    log.error("admin_api_falhou", { rota, err: e });
    if (!(await fechar(admin, auditoria, 500, ehAcao ? { erro: "interno" } : null))) log.alert("admin_auditoria_nao_fechada", { auditoria });
    return interno();
  }
}

// ---------------------------------------------------------------- leitura e ação

/** Leitura: confere a chave, conta o limite, audita (pedido = os parâmetros da consulta) e responde { dados }. */
export function leitura<T>(fazer: (c: Contexto, p: Record<string, string>) => Promise<T>): (req: Request, p: Parametros) => Promise<Response> {
  return (req, p) =>
    executar(
      req,
      p,
      async (url, params) => {
        const operador = textoCabecalho(req, "x-koda-operador").slice(0, 120) || null;
        return {
          tipo: "leitura",
          acao: null,
          alvo: uuidOrNull(params.id),
          pedido: Object.fromEntries([...url.searchParams.entries()].slice(0, 20).map(([k, v]) => [k.slice(0, 40), v.slice(0, 200)])),
          idem: null,
          operador,
        };
      },
      fazer,
      (_auditoria, resultado) => resultado,
    );
}

/** Ação: exige Idempotency-Key, X-Koda-Operador e corpo JSON até 4 KB; `validar` lança ErroAdmin 400. */
export function acao<E extends { motivo: string }, T extends object>(
  nome: NomeAcao,
  validar: (corpo: unknown) => E,
  fazer: (c: Contexto, entrada: E, alvo: string) => Promise<T>,
): (req: Request, p: Parametros) => Promise<Response> {
  return (req, p) => {
    let entradaDoPedido: E;
    let alvoDoPedido: string;
    return executar(
      req,
      p,
      async (_url, params) => {
        const idem = textoCabecalho(req, "idempotency-key");
        if (idem.length < 8 || idem.length > 80) throw new ErroAdmin(400, "invalido", "Envie Idempotency-Key com 8 a 80 caracteres.");
        const operador = textoCabecalho(req, "x-koda-operador");
        if (!operador || operador.length > 120) throw new ErroAdmin(400, "invalido", "Envie X-Koda-Operador (quem pediu a ação, até 120 caracteres).");
        const id = uuidOrNull(params.id);
        if (!id) throw new ErroAdmin(400, "invalido", "Conta inválida.");
        const corpo = await lerJson(req, MAX_CORPO);
        if (!corpo.ok) throw new ErroAdmin(400, "invalido", corpo.status === 413 ? "Corpo maior que 4 KB." : "Corpo não é JSON válido.");
        const motivo = isRecord(corpo.dados) && typeof corpo.dados.motivo === "string" ? corpo.dados.motivo.trim() : "";
        if (motivo.length < 5 || motivo.length > 300) throw new ErroAdmin(400, "invalido", "Informe o motivo (5 a 300 caracteres).");
        entradaDoPedido = validar(corpo.dados);
        alvoDoPedido = id;
        return { tipo: "acao", acao: nome, alvo: id, pedido: entradaDoPedido, idem, operador };
      },
      (c) => fazer(c, entradaDoPedido, alvoDoPedido),
      // repetida: a guarda achou a resposta gravada (mesma Idempotency-Key), ou a própria ação achou a linha já fechada.
      (auditoria, resultado, repetida) => ({
        ...(isRecord(resultado) ? resultado : {}),
        auditoria,
        repetida: repetida || (isRecord(resultado) && resultado.repetida === true),
      }),
    );
  };
}
