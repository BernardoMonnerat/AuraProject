import { createHash, randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, bodyTooLarge, clientIp, jsonComLimite } from "@/lib/security";
import { isRecord, str, rejectUnknownKeys, ValidationError } from "@/lib/validate";
import { isCiclo, isPlanoPago, valorCobrado, valorNaMoeda, PACOTE, MAX_ASSENTOS, pacoteCode } from "@/lib/precos";
import { converter, isMoeda, type Moeda } from "@/lib/moedas";
import { assinaturaStripeAtiva, chaveStripe, criarSessao, ehAssinaturaStripe } from "@/lib/stripe";
import { planoDaConta } from "@/lib/plano-conta";
import { criarAssinaturaCartao, criarPix, criarPreferenciaCartao, referencia, tokenMp, vencimentoPix } from "@/lib/mercadopago";
import { siteUrl } from "@/lib/seo";
import { aparelhoDe, ligarAoAfiliado } from "@/lib/afiliados-servidor";
import { COMBO_STUDIO, PACOTE_STUDIO, VENDE_PLANOS_STUDIO, planoStudio, precoStudio, precoStudioNaMoeda } from "@/lib/studio";
import { assinaturaVale } from "@/lib/plans";

export const runtime = "nodejs";

type Alvo = { chat?: { plano: "pro" | "business"; assentos: number }; studio?: string };

/**
 * Com um plano pago valendo, só dá para pagar o MESMO plano (a renovação soma ao que falta, no aviso).
 * Trocar de plano no meio do período não tem cálculo proporcional: o aviso manteria o plano atual e a pessoa pagaria
 * sem receber. A troca é recusada aqui, antes de cobrar. Assinatura no cartão ativa também recusa um segundo pagamento
 * do mesmo produto (ela já renova sozinha; antes um segundo checkout no cartão criava outra assinatura e o cartão era
 * cobrado duas vezes por mês). "Ativa" vem de assinaturas_mp, que o aviso mantém: o provider_subscription_id da linha
 * do plano fica gravado mesmo depois de cancelada.
 */
async function cartaoAtivo(admin: NonNullable<ReturnType<typeof createAdminClient>>, id: string | null | undefined): Promise<boolean> {
  if (!id) return false;
  if (ehAssinaturaStripe(id)) return assinaturaStripeAtiva(id); // compra em outra moeda (lib/stripe.ts)
  const { data } = await admin.from("assinaturas_mp").select("status").eq("preapproval_id", id).maybeSingle();
  return data?.status === "authorized";
}

async function conflitoDePlano(userId: string, alvo: Alvo, en: boolean): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const ate = (fim: string | null) =>
    fim ? (en ? ` until ${new Date(fim).toLocaleDateString("en-US")}` : ` até ${new Date(fim).toLocaleDateString("pt-BR")}`) : "";
  const falar = en ? "To switch plans before it ends, contact us." : "Para trocar de plano antes do fim, fale com a gente.";
  if (alvo.chat) {
    const { data: sub } = await admin.from("subscriptions").select("plan,status,current_period_end,provider_subscription_id").eq("user_id", userId).maybeSingle();
    if (sub && (sub.plan === "pro" || sub.plan === "business") && assinaturaVale(sub)) {
      const nome = sub.plan === "pro" ? "Pro" : "Business";
      if (await cartaoAtivo(admin, sub.provider_subscription_id)) {
        return en ? `You already have Aura ${nome} on a card subscription, which renews on its own.` : `Você já tem o Aura ${nome} numa assinatura no cartão, que renova sozinha.`;
      }
      let mesmo = sub.plan === alvo.chat.plano;
      if (mesmo && alvo.chat.plano === "business") {
        const { data: eq } = await admin.from("equipes").select("assentos").eq("dono", userId).maybeSingle();
        mesmo = (eq?.assentos ?? 1) === alvo.chat.assentos;
      }
      if (!mesmo) return en ? `You already have Aura ${nome}${ate(sub.current_period_end)}. ${falar}` : `Você já tem o Aura ${nome} valendo${ate(sub.current_period_end)}. ${falar}`;
    }
  }
  if (alvo.studio) {
    const { data: st } = await admin.from("studio_assinaturas").select("plano,status,current_period_end,provider_subscription_id").eq("user_id", userId).maybeSingle();
    if (st && assinaturaVale(st)) {
      const nome = planoStudio(String(st.plano))?.nome ?? "Studio";
      if (await cartaoAtivo(admin, st.provider_subscription_id))
        return en ? `You already have ${nome} on a card subscription, which renews on its own.` : `Você já tem o ${nome} numa assinatura no cartão, que renova sozinha.`;
    }
    if (st && assinaturaVale(st) && st.plano !== alvo.studio) {
      const nome = planoStudio(String(st.plano))?.nome ?? "Studio";
      return en ? `You already have ${nome}${ate(st.current_period_end)}. ${falar}` : `Você já tem o ${nome} valendo${ate(st.current_period_end)}. ${falar}`;
    }
  }
  return null;
}
export const dynamic = "force-dynamic";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CHAVES = ["plano", "ciclo", "metodo", "nome", "email", "lang", "assentos", "produto", "tentativa", "cupom", "moeda"] as const;

/**
 * Chave que impede cobrança em dobro no Mercado Pago: o mesmo toque repetido (clique duplo, conexão que caiu e tentou de
 * novo) devolve o mesmo Pix. Junta conta, produto, valor, forma e o número da tentativa que a tela criou; a janela de
 * tempo faz um Pix perto de vencer dar lugar a um novo. Sem tentativa (tela antiga aberta): cada pedido é um.
 */
function chaveUnica(tentativa: unknown, janela: number, ...partes: (string | number)[]): string {
  if (typeof tentativa !== "string" || !/^[0-9a-f-]{36}$/i.test(tentativa)) return randomUUID();
  return createHash("sha256").update([tentativa, janela, ...partes].join("|")).digest("hex");
}

function resp(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Guarda a assinatura no cartão assim que ela é criada (ainda "pending"): ao excluir a conta, ela é cancelada no
 * Mercado Pago mesmo que a pessoa termine o cadastro do cartão depois (app/api/account/delete).
 */
async function guardarAssinatura(userId: string, id: string, produto: "plano" | "studio" | "combo") {
  const admin = createAdminClient();
  if (!admin) return;
  const { error } = await admin
    .from("assinaturas_mp")
    .upsert({ preapproval_id: id, user_id: userId, produto, status: "pending" }, { onConflict: "preapproval_id", ignoreDuplicates: true });
  if (error) log.warn("checkout_assinatura_nao_guardada", { user: userId, assinatura: id, code: error.code });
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

    const lido = await jsonComLimite(req, 4_000);
    if (lido.grande) return resp({ erro: "Pedido grande demais." }, 413);
    const raw: unknown = lido.dados;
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
    const vence = vencimentoPix();
    const chaveDe = (ref: string, centavos: number) => chaveUnica(raw.tentativa, vence.getTime(), ref, centavos, String(raw.metodo), email);
    // Compra em outra moeda (lib/moedas.ts): só cartão, pela página de pagamento da Stripe, no valor daquela moeda.
    const fora = raw.metodo === "internacional" || (isMoeda(raw.moeda) && raw.moeda !== "BRL");
    if (fora && (!isMoeda(raw.moeda) || raw.moeda === "BRL")) return resp({ erro: "Moeda inválida." }, 400);
    const moeda = (fora ? raw.moeda : "BRL") as Moeda;
    const metodoOk = raw.metodo === "pix" || raw.metodo === "cartao" || fora;
    const semChave = () => (fora ? !chaveStripe() : !tokenMp());
    const demoFora = (valor: number, codigo: string) => resp({ modo: "demo", valor, moeda, copiaECola: `DEMONSTRACAO-AURA-${codigo}-${moeda}-SEM-COBRANCA` });
    /** Abre a página da Stripe e devolve o endereço dela (o navegador vai para lá, como no cartão do Mercado Pago). */
    const cobrarFora = async (o: { valor: number; titulo: string; ref: string; volta: string; intervalo?: "month" | "year" }) => {
      const base = siteUrl();
      const s = await criarSessao({
        valor: o.valor,
        moeda: moeda as Exclude<Moeda, "BRL">,
        titulo: o.titulo,
        email,
        ref: o.ref,
        voltaUrl: `${base}${o.volta}`,
        cancelaUrl: `${base}${o.volta.split("?")[0]}`,
        intervalo: o.intervalo,
        chave: chaveDe(o.ref, o.valor),
      });
      log.info("checkout_internacional_criado", { ref: o.ref.split("|").slice(1).join("|"), moeda, sessao: s.id });
      return resp({ modo: "real", tipo: "cartao", url: s.url });
    };

    // ---------- Aura Studio: plano do Studio (mensal ou anual), pacote avulso ou combinado Pro + Studio (qualquer conta) ----------
    if (raw.produto === "studio") {
      if (!metodoOk) return resp({ erro: "Forma de pagamento inválida." }, 400);
      // Desde a 1.11.0 os créditos do Studio vêm nos planos Pro e Business: só o pacote avulso ainda é vendido.
      // Planos do Studio e o combinado não aceitam compra nova (quem já tem continua recebendo pelo aviso de pagamento).
      if (raw.plano !== PACOTE_STUDIO.id && !VENDE_PLANOS_STUDIO) return resp({ erro: "Os créditos do Studio agora vêm nos planos Pro e Business." }, 400);
      const combo = raw.plano === COMBO_STUDIO.id;
      const ps = combo || raw.plano === PACOTE_STUDIO.id ? null : planoStudio(String(raw.plano));
      if (!ps && !combo && raw.plano !== PACOTE_STUDIO.id) return resp({ erro: "Plano inválido." }, 400);
      const ciclo: "mensal" | "anual" = ps && raw.ciclo === "anual" ? "anual" : "mensal";
      const valor = combo ? COMBO_STUDIO.centavos : ps ? precoStudio(ps, ciclo) : PACOTE_STUDIO.centavos;
      const valorFora = combo ? converter(COMBO_STUDIO.centavos, moeda) : ps ? precoStudioNaMoeda(ps, ciclo, moeda) : converter(PACOTE_STUDIO.centavos, moeda);
      const id = combo ? COMBO_STUDIO.id : (ps?.id ?? PACOTE_STUDIO.id);
      if (fora && semChave()) return demoFora(valorFora, id.toUpperCase());
      if (!fora && semChave()) return resp({ modo: "demo", valor, copiaECola: `DEMONSTRACAO-AURA-${id.toUpperCase()}-${ciclo.toUpperCase()}-SEM-COBRANCA` });
      const sb = await createClient();
      const {
        data: { user: u },
      } = await sb.auth.getUser();
      if (!u) return resp({ precisaLogin: true }, 401);
      if (combo || ps) {
        const conflito = await conflitoDePlano(u.id, combo ? { chat: { plano: COMBO_STUDIO.chat, assentos: 1 }, studio: COMBO_STUDIO.studio } : { studio: ps!.id }, raw.lang !== "pt");
        if (conflito) return resp({ erro: conflito }, 409);
      }
      const ref = combo ? referencia(u.id, "combo", "mensal") : ps ? referencia(u.id, ps.id, ciclo) : referencia(u.id, PACOTE_STUDIO.id, "unico");
      const base = siteUrl();
      const titulo = combo
        ? `${COMBO_STUDIO.nome}: chat Pro + ${planoStudio(COMBO_STUDIO.studio)!.creditos} créditos por mês`
        : ps
          ? `Aura ${ps.nome}${ciclo === "anual" ? " anual" : ""}: ${ps.creditos} créditos por mês`
          : `Aura Studio: pacote de ${PACOTE_STUDIO.creditos} créditos`;
      if (fora) {
        const tituloFora = combo
          ? `Aura Pro + Studio: ${planoStudio(COMBO_STUDIO.studio)!.creditos} credits a month`
          : ps
            ? `Aura ${ps.nome}${ciclo === "anual" ? " (yearly)" : ""}: ${ps.creditos} credits a month`
            : `Aura Studio: ${PACOTE_STUDIO.creditos} credits`;
        return cobrarFora({ valor: valorFora, titulo: tituloFora, ref, volta: ps || combo ? "/app/studio?assinatura=ok" : "/app/studio?pagamento=ok", intervalo: ps ? (ciclo === "anual" ? "year" : "month") : combo ? "month" : undefined });
      }
      if (raw.metodo === "pix") {
        const p = await criarPix({ valorCentavos: valor, descricao: titulo, email, nome, ref, avisoUrl: `${base}/api/pagamentos/aviso`, chave: chaveDe(ref, valor), vence });
        const td = p.point_of_interaction?.transaction_data;
        if (!td?.qr_code) throw new Error("pix_sem_qr");
        log.info("checkout_studio_pix", { user: u.id, produto: id, ciclo, pagamento: p.id });
        return resp({ modo: "real", tipo: "pix", id: String(p.id), qr: td.qr_code_base64 ?? null, copiaECola: td.qr_code });
      }
      // Cartão: mensal (plano ou combinado) vira assinatura que renova sozinha; anual e pacote são pagamento único.
      if ((ps && ciclo === "mensal") || combo) {
        const a = await criarAssinaturaCartao({ valorCentavos: valor, meses: 1, motivo: titulo, email, ref, voltaUrl: `${base}/app/studio?assinatura=ok`, chave: chaveDe(ref, valor) });
        await guardarAssinatura(u.id, a.id, combo ? "combo" : "studio");
        return resp({ modo: "real", tipo: "cartao", url: a.init_point });
      }
      const pref = await criarPreferenciaCartao({ valorCentavos: valor, titulo, email, ref, voltaUrl: `${base}/app/studio?pagamento=ok`, avisoUrl: `${base}/api/pagamentos/aviso` });
      return resp({ modo: "real", tipo: "cartao", url: pref.init_point });
    }

    // ---------- Créditos do Aura Code (qualquer conta, inclusive a grátis) ----------
    if (raw.produto === "code") {
      const pc = pacoteCode(raw.plano);
      if (!metodoOk || !pc) return resp({ erro: "Pacote inválido." }, 400);
      if (fora && semChave()) return demoFora(converter(pc.centavos, moeda), pc.id.toUpperCase());
      if (!fora && semChave()) return resp({ modo: "demo", valor: pc.centavos, copiaECola: `DEMONSTRACAO-AURA-${pc.id.toUpperCase()}-SEM-COBRANCA` });
      const sb = await createClient();
      const {
        data: { user: u },
      } = await sb.auth.getUser();
      if (!u) return resp({ precisaLogin: true }, 401);
      const ref = referencia(u.id, pc.id, "unico");
      const base = siteUrl();
      const titulo = `Aura Code: ${pc.creditos} créditos`;
      if (fora) return cobrarFora({ valor: converter(pc.centavos, moeda), titulo: `Aura Code: ${pc.creditos} credits`, ref, volta: "/app/code?creditos=ok" });
      if (raw.metodo === "pix") {
        const p = await criarPix({ valorCentavos: pc.centavos, descricao: titulo, email, nome, ref, avisoUrl: `${base}/api/pagamentos/aviso`, chave: chaveDe(ref, pc.centavos), vence });
        const td = p.point_of_interaction?.transaction_data;
        if (!td?.qr_code) throw new Error("pix_sem_qr");
        log.info("checkout_code_pix", { user: u.id, pacote: pc.id, pagamento: p.id });
        return resp({ modo: "real", tipo: "pix", id: String(p.id), qr: td.qr_code_base64 ?? null, copiaECola: td.qr_code });
      }
      const pref = await criarPreferenciaCartao({ valorCentavos: pc.centavos, titulo, email, ref, voltaUrl: `${base}/app/code?creditos=ok`, avisoUrl: `${base}/api/pagamentos/aviso` });
      return resp({ modo: "real", tipo: "cartao", url: pref.init_point });
    }

    // ---------- Pacote de mensagens extras (só para quem já é Pro ou Business) ----------
    if (raw.produto === "pacote") {
      if (!metodoOk) return resp({ erro: "Forma de pagamento inválida." }, 400);
      if (fora && semChave()) return demoFora(converter(PACOTE.centavos, moeda), "PACOTE-EXTRA");
      if (!fora && semChave()) return resp({ modo: "demo", valor: PACOTE.centavos, copiaECola: "DEMONSTRACAO-AURA-PACOTE-EXTRA-SEM-COBRANCA" });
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
      if (fora) return cobrarFora({ valor: converter(PACOTE.centavos, moeda), titulo: `Aura: extra messages (${PACOTE.mensagensTop} with top AIs)`, ref, volta: "/app/settings?pacote=ok" });
      if (raw.metodo === "pix") {
        const p = await criarPix({ valorCentavos: PACOTE.centavos, descricao: titulo, email, nome, ref, avisoUrl: `${base}/api/pagamentos/aviso`, chave: chaveDe(ref, PACOTE.centavos), vence });
        const td = p.point_of_interaction?.transaction_data;
        if (!td?.qr_code) throw new Error("pix_sem_qr");
        return resp({ modo: "real", tipo: "pix", id: String(p.id), qr: td.qr_code_base64 ?? null, copiaECola: td.qr_code });
      }
      const pref = await criarPreferenciaCartao({ valorCentavos: PACOTE.centavos, titulo, email, ref, voltaUrl: `${base}/app/settings?pacote=ok`, avisoUrl: `${base}/api/pagamentos/aviso` });
      return resp({ modo: "real", tipo: "cartao", url: pref.init_point });
    }

    const { plano, ciclo, metodo } = raw;
    const assentos = plano === "business" ? Math.min(Math.max(1, Math.floor(Number(raw.assentos ?? 1)) || 1), MAX_ASSENTOS) : 1;
    if (!isPlanoPago(plano) || !isCiclo(ciclo) || !metodoOk) return resp({ erro: "Plano inválido." }, 400);

    const valor = valorCobrado(plano, ciclo, assentos);
    const nomePlano = `Aura ${plano === "pro" ? "Pro" : `Business, ${assentos} ${assentos === 1 ? "lugar" : "lugares"}`} (${ciclo})`;

    // ---------- Modo de demonstração ----------
    if (fora && semChave()) return demoFora(valorNaMoeda(plano, ciclo, assentos, moeda), `${plano.toUpperCase()}-${ciclo.toUpperCase()}`);
    if (!fora && semChave()) {
      return resp({ modo: "demo", valor, copiaECola: `DEMONSTRACAO-AURA-${plano.toUpperCase()}-${ciclo.toUpperCase()}-SEM-COBRANCA` });
    }

    // ---------- Pagamento real ----------
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return resp({ precisaLogin: true }, 401);
    const conflito = await conflitoDePlano(user.id, { chat: { plano, assentos } }, raw.lang !== "pt");
    if (conflito) return resp({ erro: conflito }, 409);

    // Afiliado: pelo cookie do link ou pelo cupom digitado na compra (o cupom vale mesmo sem o link).
    const adminAfiliado = createAdminClient();
    if (adminAfiliado) {
      const aparelho = aparelhoDe(req);
      const cupom = typeof raw.cupom === "string" && raw.cupom.trim() ? raw.cupom : undefined;
      const r = await ligarAoAfiliado(adminAfiliado, user, { cupom, aparelho });
      if (cupom && r === "cupom_invalido") return resp({ erro: raw.lang === "en" ? "Coupon not found. Check the code or leave it blank." : "Cupom não encontrado. Confira o código ou deixe em branco." }, 400);
    }

    const ref = referencia(user.id, plano, ciclo, assentos);
    const base = siteUrl();

    if (fora) {
      const tituloFora = `Aura ${plano === "pro" ? "Pro" : `Business, ${assentos} ${assentos === 1 ? "seat" : "seats"}`} (${ciclo === "anual" ? "yearly" : "monthly"})`;
      return cobrarFora({ valor: valorNaMoeda(plano, ciclo, assentos, moeda), titulo: tituloFora, ref, volta: "/app/settings?assinatura=ok", intervalo: ciclo === "anual" ? "year" : "month" });
    }

    if (metodo === "pix") {
      const p = await criarPix({
        valorCentavos: valor,
        descricao: nomePlano,
        email,
        nome,
        ref,
        avisoUrl: `${base}/api/pagamentos/aviso`,
        chave: chaveDe(ref, valor),
        vence,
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
      chave: chaveDe(ref, valor),
    });
    await guardarAssinatura(user.id, a.id, "plano");
    log.info("checkout_cartao_criado", { user: user.id, plano, ciclo, assinatura: a.id });
    return resp({ modo: "real", tipo: "cartao", url: a.init_point });
  } catch (err) {
    log.error("checkout_falhou", { err });
    return resp({ erro: "Não foi possível iniciar o pagamento agora." }, 502);
  }
}
