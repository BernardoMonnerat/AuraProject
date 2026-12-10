import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { log } from "@/lib/log";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, bodyTooLarge, clientIp } from "@/lib/security";
import { isRecord, str, rejectUnknownKeys, ValidationError } from "@/lib/validate";
import { isCiclo, isPlanoPago, valorCobrado, PACOTE, MAX_ASSENTOS } from "@/lib/precos";
import { planoDaConta } from "@/lib/plano-conta";
import { criarAssinaturaCartao, criarPix, criarPreferenciaCartao, referencia, tokenMp } from "@/lib/mercadopago";
import { siteUrl } from "@/lib/seo";
import { COMBO_STUDIO, PACOTE_STUDIO, planoStudio, precoStudio } from "@/lib/studio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CHAVES = ["plano", "ciclo", "metodo", "nome", "email", "lang", "assentos", "produto"] as const;

function resp(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Inicia a compra. O valor é calculado aqui (lib/precos.ts), nunca aceito do navegador.
 * Sem chave do Mercado Pago: modo de demonstração (nada é cobrado, nada é gravado).
 * Com chave: exige conta logada, para o plano ser ativado na conta certa quando o pagamento aprovar.
 */
export async function POST(req: Request) {
  const ip = clientIp(req);
  try {
    if (!sameOrigin(req)) return resp({ erro: "Origem não permitida." }, 403);
    if (!isJson(req)) return resp({ erro: "Formato inválido." }, 415);
    if (bodyTooLarge(req, 4_000)) return resp({ erro: "Pedido grande demais." }, 413);
    const lim = hit(`checkout:${ip}`, 10, 10 * 60_000);
    if (!lim.ok) return resp({ erro: "Muitas tentativas. Tente daqui a pouco." }, 429);

    const raw: unknown = await req.json().catch(() => null);
    if (!isRecord(raw)) return resp({ erro: "Pedido inválido." }, 400);

    let nome: string, email: string;
    try {
      rejectUnknownKeys(raw, CHAVES);
      nome = str(raw.nome, { field: "Nome", min: 1, max: 120 });
      email = str(raw.email, { field: "E-mail", min: 3, max: 200 }).toLowerCase();
    } catch (err) {
      if (err instanceof ValidationError) return resp({ erro: err.message }, 400);
      throw err;
    }
    if (!EMAIL.test(email)) return resp({ erro: "E-mail inválido." }, 400);
    const metodoOk = raw.metodo === "pix" || raw.metodo === "cartao";

    // ---------- Aura Studio: plano do Studio (mensal ou anual), pacote avulso ou combinado Pro + Studio (qualquer conta) ----------
    if (raw.produto === "studio") {
      if (!metodoOk) return resp({ erro: "Forma de pagamento inválida." }, 400);
      const combo = raw.plano === COMBO_STUDIO.id;
      const ps = combo || raw.plano === PACOTE_STUDIO.id ? null : planoStudio(String(raw.plano));
      if (!ps && !combo && raw.plano !== PACOTE_STUDIO.id) return resp({ erro: "Plano inválido." }, 400);
      const ciclo: "mensal" | "anual" = ps && raw.ciclo === "anual" ? "anual" : "mensal";
      const valor = combo ? COMBO_STUDIO.centavos : ps ? precoStudio(ps, ciclo) : PACOTE_STUDIO.centavos;
      const id = combo ? COMBO_STUDIO.id : (ps?.id ?? PACOTE_STUDIO.id);
      if (!tokenMp()) return resp({ modo: "demo", valor, copiaECola: `DEMONSTRACAO-AURA-${id.toUpperCase()}-${ciclo.toUpperCase()}-SEM-COBRANCA` });
      const sb = await createClient();
      const {
        data: { user: u },
      } = await sb.auth.getUser();
      if (!u) return resp({ precisaLogin: true }, 401);
      const ref = combo ? referencia(u.id, "combo", "mensal") : ps ? referencia(u.id, ps.id, ciclo) : referencia(u.id, PACOTE_STUDIO.id, "unico");
      const base = siteUrl();
      const titulo = combo
        ? `${COMBO_STUDIO.nome}: chat Pro + ${planoStudio(COMBO_STUDIO.studio)!.creditos} créditos por mês`
        : ps
          ? `Aura ${ps.nome}${ciclo === "anual" ? " anual" : ""}: ${ps.creditos} créditos por mês`
          : `Aura Studio: pacote de ${PACOTE_STUDIO.creditos} créditos`;
      if (raw.metodo === "pix") {
        const p = await criarPix({ valorCentavos: valor, descricao: titulo, email, nome, ref, avisoUrl: `${base}/api/pagamentos/aviso`, chave: randomUUID() });
        const td = p.point_of_interaction?.transaction_data;
        if (!td?.qr_code) throw new Error("pix_sem_qr");
        log.info("checkout_studio_pix", { user: u.id, produto: id, ciclo, pagamento: p.id });
        return resp({ modo: "real", tipo: "pix", id: String(p.id), qr: td.qr_code_base64 ?? null, copiaECola: td.qr_code });
      }
      // Cartão: mensal (plano ou combinado) vira assinatura que renova sozinha; anual e pacote são pagamento único.
      if ((ps && ciclo === "mensal") || combo) {
        const a = await criarAssinaturaCartao({ valorCentavos: valor, meses: 1, motivo: titulo, email, ref, voltaUrl: `${base}/app/studio?assinatura=ok` });
        return resp({ modo: "real", tipo: "cartao", url: a.init_point });
      }
      const pref = await criarPreferenciaCartao({ valorCentavos: valor, titulo, email, ref, voltaUrl: `${base}/app/studio?pagamento=ok`, avisoUrl: `${base}/api/pagamentos/aviso` });
      return resp({ modo: "real", tipo: "cartao", url: pref.init_point });
    }

    // ---------- Pacote de mensagens extras (só para quem já é Pro ou Business) ----------
    if (raw.produto === "pacote") {
      if (!metodoOk) return resp({ erro: "Forma de pagamento inválida." }, 400);
      if (!tokenMp()) return resp({ modo: "demo", valor: PACOTE.centavos, copiaECola: "DEMONSTRACAO-AURA-PACOTE-EXTRA-SEM-COBRANCA" });
      const sb = await createClient();
      const {
        data: { user: u },
      } = await sb.auth.getUser();
      if (!u) return resp({ precisaLogin: true }, 401);
      const conta = await planoDaConta(sb, u.id);
      if (conta.id !== "pro" && conta.id !== "business") return resp({ erro: "O pacote extra é para quem já assina o Pro ou o Business." }, 400);
      const ref = referencia(u.id, "pacote", "unico");
      const base = siteUrl();
      const titulo = `Aura: pacote de mensagens extras (${PACOTE.mensagensTop} com IAs top)`;
      if (raw.metodo === "pix") {
        const p = await criarPix({ valorCentavos: PACOTE.centavos, descricao: titulo, email, nome, ref, avisoUrl: `${base}/api/pagamentos/aviso`, chave: randomUUID() });
        const td = p.point_of_interaction?.transaction_data;
        if (!td?.qr_code) throw new Error("pix_sem_qr");
        return resp({ modo: "real", tipo: "pix", id: String(p.id), qr: td.qr_code_base64 ?? null, copiaECola: td.qr_code });
      }
      const pref = await criarPreferenciaCartao({ valorCentavos: PACOTE.centavos, titulo, email, ref, voltaUrl: `${base}/app/settings?pacote=ok`, avisoUrl: `${base}/api/pagamentos/aviso` });
      return resp({ modo: "real", tipo: "cartao", url: pref.init_point });
    }

    const { plano, ciclo, metodo } = raw;
    const assentos = plano === "business" ? Math.min(Math.max(1, Math.floor(Number(raw.assentos ?? 1)) || 1), MAX_ASSENTOS) : 1;
    if (!isPlanoPago(plano) || !isCiclo(ciclo) || (metodo !== "pix" && metodo !== "cartao")) return resp({ erro: "Plano inválido." }, 400);

    const valor = valorCobrado(plano, ciclo, assentos);
    const nomePlano = `Aura ${plano === "pro" ? "Pro" : `Business, ${assentos} ${assentos === 1 ? "lugar" : "lugares"}`} (${ciclo})`;

    // ---------- Modo de demonstração ----------
    if (!tokenMp()) {
      return resp({ modo: "demo", valor, copiaECola: `DEMONSTRACAO-AURA-${plano.toUpperCase()}-${ciclo.toUpperCase()}-SEM-COBRANCA` });
    }

    // ---------- Pagamento real ----------
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return resp({ precisaLogin: true }, 401);

    const ref = referencia(user.id, plano, ciclo, assentos);
    const base = siteUrl();

    if (metodo === "pix") {
      const p = await criarPix({
        valorCentavos: valor,
        descricao: nomePlano,
        email,
        nome,
        ref,
        avisoUrl: `${base}/api/pagamentos/aviso`,
        chave: randomUUID(),
      });
      const td = p.point_of_interaction?.transaction_data;
      if (!td?.qr_code) throw new Error("pix_sem_qr");
      log.info("checkout_pix_criado", { user: user.id, plano, ciclo, pagamento: p.id });
      return resp({ modo: "real", tipo: "pix", id: String(p.id), qr: td.qr_code_base64 ?? null, copiaECola: td.qr_code });
    }

    const a = await criarAssinaturaCartao({
      valorCentavos: valor,
      meses: ciclo === "anual" ? 12 : 1,
      motivo: nomePlano,
      email,
      ref,
      voltaUrl: `${base}/app/settings?assinatura=ok`,
    });
    log.info("checkout_cartao_criado", { user: user.id, plano, ciclo, assinatura: a.id });
    return resp({ modo: "real", tipo: "cartao", url: a.init_point });
  } catch (err) {
    log.error("checkout_falhou", { err });
    return resp({ erro: "Não foi possível iniciar o pagamento agora." }, 502);
  }
}
