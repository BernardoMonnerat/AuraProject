/**
 * Ações da API administrativa (mexem em cobrança): estender o vencimento, somar ou tirar créditos do Studio e cancelar
 * a assinatura no cartão. Todas passam pela guarda (acao() em guarda.ts: chave, limite, Idempotency-Key, operador,
 * motivo e auditoria) e são idempotentes pelo id da auditoria: a guarda reabre uma linha parada há mais de 60 s, e a
 * ação pode rodar de novo sem efeito dobrado.
 *
 * - Vencimento e créditos: uma função SQL faz tudo numa transação (trava a linha da auditoria, grava o efeito e o
 *   resultado com status 200). Linha já fechada: a função devolve o resultado gravado, sem refazer.
 * - Cartão: cancela no Mercado Pago (cancelarAssinatura, que ignora a já cancelada) e marca cada uma em seguida;
 *   admin_cartoes_cancelados guarda as que cada ação cancelou, para a nova tentativa responder com todas. Se o MP falha
 *   depois de alguma já cancelada, a auditoria fecha com 502 e a lista delas (`canceladas`).
 */
import "server-only";
import { ErroAdmin, type Contexto } from "@/lib/admin-api/guarda";
import { log } from "@/lib/log";
import { buscarAssinatura, cancelarAssinatura } from "@/lib/mercadopago";
import { isRecord } from "@/lib/validate";

type Produto = "chat" | "studio";
type Base = { auditoria: number; repetida: boolean };
export type Vencimento = Base & { produto: Produto; antes: string | null; depois: string };
export type Creditos = Base & { delta: number; saldo: number };
export type CancelarCartao = Base & { canceladas: string[] };

export type EntradaVencimento = { produto: Produto; dias: number; motivo: string };
export type EntradaCreditos = { delta: number; motivo: string };
export type EntradaCancelarCartao = { produto: Produto; motivo: string };

// ---------------------------------------------------------------- erros de regra (409) com a mensagem da tela

const MENSAGENS: Record<string, string> = {
  sem_plano: "Esta conta não tem plano pago neste produto.",
  assinatura_no_cartao: "Assinatura no cartão renova sozinha: não dá para estender o vencimento.",
  saldo_insuficiente: "O saldo de créditos não pode ficar negativo.",
  sem_assinatura: "Esta conta não tem assinatura no cartão para cancelar.",
  sem_vencimento: "Este plano não tem vencimento.",
};

const contaNaoEncontrada = () => new ErroAdmin(404, "nao_encontrado", "Conta não encontrada.");

/** {"erro": código} devolvido pela função SQL vira ErroAdmin (404 para conta inexistente, 409 para regra conhecida). */
function erroDaFuncao(codigo: unknown): ErroAdmin {
  if (codigo === "nao_encontrado") return contaNaoEncontrada();
  if (typeof codigo === "string" && MENSAGENS[codigo]) return new ErroAdmin(409, codigo, MENSAGENS[codigo]);
  throw new Error(`código de erro desconhecido da função SQL: ${String(codigo).slice(0, 40)}`);
}

// ---------------------------------------------------------------- validação do corpo (motivo já conferido pela guarda)

const invalido = (mensagem: string) => new ErroAdmin(400, "invalido", mensagem);

/** Corpo como objeto, só com os campos conhecidos (como rejectUnknownKeys), e o motivo aparado. */
function objeto(corpo: unknown, campos: readonly string[]): { c: Record<string, unknown>; motivo: string } {
  if (!isRecord(corpo)) throw invalido("Corpo inválido.");
  for (const k of Object.keys(corpo)) if (!campos.includes(k)) throw invalido(`Campo desconhecido: ${k.slice(0, 40)}.`);
  const motivo = typeof corpo.motivo === "string" ? corpo.motivo.trim() : "";
  if (motivo.length < 5 || motivo.length > 300) throw invalido("Informe o motivo (5 a 300 caracteres).");
  return { c: corpo, motivo };
}

function produtoDe(v: unknown): Produto {
  if (v !== "chat" && v !== "studio") throw invalido('Produto inválido: use "chat" ou "studio".');
  return v;
}

/** Inteiro de verdade (número JSON, sem texto nem fração) entre min e max. */
function inteiroEntre(v: unknown, min: number, max: number): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null;
}

export function validarVencimento(corpo: unknown): EntradaVencimento {
  const { c, motivo } = objeto(corpo, ["produto", "dias", "motivo"]);
  const produto = produtoDe(c.produto);
  const dias = inteiroEntre(c.dias, 1, 365);
  if (dias === null) throw invalido("Dias inválidos: um número inteiro de 1 a 365.");
  return { produto, dias, motivo };
}

export function validarCreditos(corpo: unknown): EntradaCreditos {
  const { c, motivo } = objeto(corpo, ["delta", "motivo"]);
  const delta = inteiroEntre(c.delta, -1000, 1000);
  if (delta === null || delta === 0) throw invalido("Créditos inválidos: um número inteiro de -1000 a 1000, diferente de zero.");
  return { delta, motivo };
}

export function validarCancelarCartao(corpo: unknown): EntradaCancelarCartao {
  const { c, motivo } = objeto(corpo, ["produto", "motivo"]);
  return { produto: produtoDe(c.produto), motivo };
}

// ---------------------------------------------------------------- vencimento e créditos (uma função SQL cada)

async function chamarAcaoSql(c: Contexto, funcao: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { data, error } = await c.admin.rpc(funcao, args);
  if (error || !isRecord(data)) throw new Error(`${funcao}: ${error?.message ?? "resposta vazia"}`);
  if ("erro" in data) throw erroDaFuncao(data.erro);
  return data;
}

export async function estenderVencimento(c: Contexto, e: EntradaVencimento, alvo: string): Promise<Vencimento> {
  const r = await chamarAcaoSql(c, "admin_estender_vencimento", { p_auditoria: c.auditoria, p_user: alvo, p_produto: e.produto, p_dias: e.dias });
  return {
    auditoria: c.auditoria,
    repetida: r.repetida === true,
    produto: r.produto === "studio" ? "studio" : "chat",
    antes: typeof r.antes === "string" ? r.antes : null,
    depois: String(r.depois),
  };
}

export async function ajustarCreditos(c: Contexto, e: EntradaCreditos, alvo: string): Promise<Creditos> {
  const r = await chamarAcaoSql(c, "admin_ajustar_creditos_studio", { p_auditoria: c.auditoria, p_user: alvo, p_delta: e.delta });
  return { auditoria: c.auditoria, repetida: r.repetida === true, delta: Number(r.delta), saldo: Number(r.saldo) };
}

// ---------------------------------------------------------------- cancelar cartão

type Resposta<T> = { data: T | null; error: { message: string } | null };
function ler<T>(r: Resposta<T>, onde: string): T | null {
  if (r.error) throw new Error(`${onde}: ${r.error.message}`);
  return r.data;
}

/**
 * Cancela no Mercado Pago as assinaturas no cartão da conta para o produto: as de assinaturas_mp ainda não canceladas
 * (chat: produto plano e combo; studio: studio e combo) e a da coluna provider_subscription_id da linha do produto, se
 * ela ainda vale e não está marcada como cancelada. Cada uma é marcada logo depois do MP confirmar; se o MP falha no meio,
 * as já canceladas ficam marcadas e a nova tentativa (mesma Idempotency-Key) termina o resto. O plano cai quando o aviso
 * do MP chega (app/api/pagamentos/aviso).
 */
export async function cancelarCartao(c: Contexto, e: EntradaCancelarCartao, alvo: string): Promise<CancelarCartao> {
  const a = c.admin;
  const perfil = ler(await a.from("profiles").select("id").eq("id", alvo).maybeSingle(), "profiles");
  if (!perfil) throw contaNaoEncontrada();

  const produtos = e.produto === "chat" ? ["plano", "combo"] : ["studio", "combo"];
  const [doMp, linhaProduto, jaFeitas] = await Promise.all([
    a.from("assinaturas_mp").select("preapproval_id, produto, status").eq("user_id", alvo).in("produto", produtos).order("created_at"),
    e.produto === "chat"
      ? a.from("subscriptions").select("provider_subscription_id, status").eq("user_id", alvo).maybeSingle()
      : a.from("studio_assinaturas").select("provider_subscription_id, status, combo").eq("user_id", alvo).maybeSingle(),
    a.from("admin_cartoes_cancelados").select("preapproval_id").eq("auditoria", c.auditoria).order("em"),
  ]);
  const linhas = (ler(doMp, "assinaturas_mp") ?? []) as { preapproval_id: string; produto: string; status: string }[];
  const linha = ler(linhaProduto, e.produto === "chat" ? "subscriptions" : "studio_assinaturas") as
    | { provider_subscription_id: string | null; status: string | null; combo?: boolean }
    | null;
  const antes = ((ler(jaFeitas, "admin_cartoes_cancelados") ?? []) as { preapproval_id: string }[]).map((x) => x.preapproval_id);

  // id → produto (para a marcação de uma assinatura antiga que só existe na coluna).
  const aCancelar = new Map<string, string>();
  for (const l of linhas) if (l.status !== "cancelled") aCancelar.set(l.preapproval_id, l.produto);
  const daColuna = linha?.status === "active" ? (linha.provider_subscription_id ?? "").trim() : "";
  if (daColuna && !aCancelar.has(daColuna) && !linhas.some((l) => l.preapproval_id === daColuna)) {
    // Sem linha em assinaturas_mp para este produto (assinatura antiga): só entra se o id não tiver linha nenhuma, nem com
    // outro produto, nem de outra conta (nunca cancelar o cartão de outra pessoa, nem uma já cancelada).
    const registrada = ler(await a.from("assinaturas_mp").select("user_id").eq("preapproval_id", daColuna).maybeSingle(), "assinaturas_mp");
    if (!registrada) aCancelar.set(daColuna, e.produto === "chat" ? "plano" : linha?.combo ? "combo" : "studio");
  }
  if (!aCancelar.size && !antes.length) throw new ErroAdmin(409, "sem_assinatura", MENSAGENS.sem_assinatura);

  const canceladas = [...antes];
  for (const [id, produto] of aCancelar) {
    try {
      // cancelarAssinatura trata "não existe no MP" como feito, em silêncio: a leitura antes deixa isso no log.
      const existe = await buscarAssinatura(id).then(
        () => true,
        (err: unknown) => {
          if ((err as Error)?.message === "mercadopago_404") return false;
          throw err;
        },
      );
      if (existe) await cancelarAssinatura(id);
      else log.warn("admin_cartao_nao_achado_no_mp", { auditoria: c.auditoria, assinatura: id });
    } catch (err) {
      log.error("admin_cancelar_cartao_falhou", { auditoria: c.auditoria, assinatura: id, err });
      // As já canceladas (nesta tentativa ou numa anterior desta ação) ficam marcadas e vão para a auditoria.
      if (canceladas.length)
        throw new ErroAdmin(502, "mercadopago", "Parte das assinaturas foi cancelada; tente de novo para terminar.", { canceladas: [...canceladas] });
      throw new ErroAdmin(502, "mercadopago", "O Mercado Pago não confirmou o cancelamento. Tente de novo.");
    }
    const { data, error } = await a.rpc("admin_marcar_cartao_cancelado", { p_auditoria: c.auditoria, p_user: alvo, p_preapproval: id, p_produto: produto });
    if (error || data !== true) throw new Error(`admin_marcar_cartao_cancelado: ${error?.message ?? "assinatura de outra conta"}`);
    if (!canceladas.includes(id)) canceladas.push(id);
  }
  log.security("admin_cartao_cancelado", { auditoria: c.auditoria, user: alvo, produto: e.produto, total: canceladas.length });
  return { auditoria: c.auditoria, repetida: false, canceladas };
}
