/**
 * Cria ou muda um site do Aura Code no servidor, sem tela (pedido pelo WhatsApp, como o Mago da Inner).
 * Mesmas regras do Atelier (app/api/code/ia): diretor criativo no site novo, IA top se a cota do plano cobrir,
 * senão créditos do Code (reserva + acerto), senão IA leve. O custo entra na cota (kind "code") ou nos créditos.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getModel, type AuraModel, type Nivel } from "@/lib/models";
import { IA_CODIGO } from "@/lib/atelier";
import { aplicar, lerResposta, type Arquivos } from "@/lib/code";
import { instrucoes, instrucoesDiretor } from "@/lib/code-servidor";
import { nivelDoPedido, projetoEmTexto } from "@/lib/code-nivel";
import { completar } from "@/lib/ia-simples";
import { acertarCode, creditosDoCusto, reservaCode, reservarCode, saldoCode } from "@/lib/code-creditos";
import { fatorDolar } from "@/lib/cambio";
import type { PlanoConta } from "@/lib/plano-conta";
import { somarCustoGratis } from "@/lib/visitante";
import { log } from "@/lib/log";

export type ResultadoGerar =
  | { ok: true; arquivos: Arquivos; mensagem: string; sugestoes: string[]; modelo: AuraModel; nivel: Nivel; creditos: number; mudou: string[] }
  | { ok: false; erro: "creditos_poucos" | "falhou" | "nada" };

export async function gerarSiteNoServidor(p: {
  admin: SupabaseClient;
  userId: string;
  conta: PlanoConta;
  /** Gasto do mês (US$) já somado, para saber se a cota das IAs top cobre. */
  gastoMes: number;
  pedido: string;
  arquivos: Arquivos;
  idioma?: string;
  /** Limite do dia ou do mês já batido: só segue com créditos do Code. */
  bloqueado?: boolean;
}): Promise<ResultadoGerar> {
  const { admin, userId, conta, pedido, arquivos } = p;
  const idioma = p.idioma ?? "Brazilian Portuguese";
  const vazio = !Object.keys(arquivos).some((c) => c.endsWith(".html"));
  const comDiretor = vazio;
  let nivel: Nivel = nivelDoPedido(pedido, "criar", vazio, false);
  const podeTopPlano = conta.limites.premiumModels && p.gastoMes < conta.limites.monthlyPremiumUsd;

  // Créditos do Code quando o plano não cobre a IA boa. Saldo curto: desce de IA até caber.
  let usarCreditos = false;
  let reserva = 0;
  if (p.bloqueado || (!podeTopPlano && nivel !== "leve")) {
    const saldo = await saldoCode(admin, userId);
    if (saldo > 0) {
      let n: Nivel = nivel;
      let r = reservaCode(n, "criar", comDiretor);
      while (r > saldo && n !== "leve") {
        n = n === "top" ? "medio" : "leve";
        r = reservaCode(n, "criar", comDiretor);
      }
      if (r <= saldo) {
        usarCreditos = true;
        nivel = n;
        reserva = r;
      }
    }
    if (!usarCreditos && p.bloqueado) return { ok: false, erro: "creditos_poucos" };
    if (!usarCreditos) nivel = "leve"; // grátis ou sem cota: a IA leve faz uma versão simples
  }
  const idPedido = randomUUID();
  if (usarCreditos && !(await reservarCode(admin, userId, reserva, `uso:${idPedido}`))) return { ok: false, erro: "creditos_poucos" };
  const podeTop = usarCreditos || podeTopPlano;

  let modelo: AuraModel = getModel(IA_CODIGO[nivel][0])!;
  if (modelo.premium && !podeTop) modelo = getModel("claude-haiku")!;
  const diretor = getModel(podeTop ? "claude-medio" : "claude-haiku")!;
  const maxTokens = nivel === "leve" ? 8_000 : 16_000;

  let custo = 0;
  let entrada = 0;
  let saida = 0;
  let status: "ok" | "error" = "ok";
  let resultado: ResultadoGerar = { ok: false, erro: "falhou" };
  try {
    const ultima = { role: "user" as const, content: `${projetoEmTexto(arquivos)}\n\nThe request came by WhatsApp (often a voice message transcribed): understand the intent even if it is informal or incomplete.\n\nRequest:\n${pedido}` };
    if (comDiretor) {
      try {
        const d = await completar({
          modelo: diretor.openRouterId,
          mensagens: [{ role: "system", content: instrucoesDiretor(idioma) }, { role: "user", content: `Request:\n${pedido}` }],
          maxTokens: 2_500,
          temperatura: 0.6,
        });
        custo += d.custo;
        entrada += d.tokensEntrada;
        saida += d.tokensSaida;
        const briefing = d.texto.match(/<briefing>([\s\S]*?)(<\/briefing>|$)/)?.[1].trim();
        if (briefing) ultima.content += `\n\nCreative brief (follow it fully; the person's request above stays the priority):\n${briefing.slice(0, 8_000)}`;
      } catch {
        /* sem o plano, segue só com o pedido */
      }
    }
    let ate = "";
    for (let parte = 0; parte < (comDiretor ? 4 : 3); parte++) {
      const msgs =
        parte === 0
          ? [{ role: "system" as const, content: instrucoes(idioma, "criar") }, ultima]
          : [{ role: "system" as const, content: instrucoes(idioma, "criar") }, ultima, { role: "assistant" as const, content: ate }, { role: "user" as const, content: "You were cut off by the length limit. Continue EXACTLY where you stopped, character by character, with no repetition and no preamble." }];
      const r = await completar({ modelo: modelo.openRouterId, mensagens: msgs, maxTokens, temperatura: 0.3 });
      custo += r.custo;
      entrada += r.tokensEntrada;
      saida += r.tokensSaida;
      ate += r.texto;
      // Parou antes do limite ou já fechou a mensagem final: terminou.
      if (/<\/mensagem>/.test(ate) || r.tokensSaida < maxTokens * 0.95) break;
    }
    const resposta = lerResposta(ate);
    const feito = aplicar(arquivos, resposta);
    if (!feito.mudou.length) resultado = { ok: false, erro: "nada" };
    else
      resultado = {
        ok: true,
        arquivos: feito.arquivos,
        mensagem: resposta.mensagem,
        sugestoes: resposta.sugestoes,
        modelo,
        nivel,
        creditos: usarCreditos ? creditosDoCusto(custo, await fatorDolar(), true) : 0,
        mudou: feito.mudou,
      };
  } catch (err) {
    status = "error";
    log.warn("code_whatsapp_falhou", { err: (err as Error)?.message });
  } finally {
    if (usarCreditos) {
      const real = creditosDoCusto(custo, await fatorDolar(), status === "ok");
      await acertarCode(admin, userId, `acerto:${idPedido}`, real - reserva, custo).catch((err) => log.error("code_creditos_acerto_falhou", { err, user: userId }));
    }
    const r = {
      user_id: userId, kind: "code", requested_mode: modelo.id, route_category: usarCreditos ? "creditos" : "whatsapp-site",
      provider: modelo.provider, model: modelo.openRouterId, prompt_tokens: entrada, completion_tokens: saida,
      estimated_cost: usarCreditos ? 0 : custo, status,
    };
    const { error } = await admin.from("model_requests").insert(r);
    if (error) log.warn("code_registro_falhou", { err: error });
    if (!usarCreditos && conta.id === "free" && custo > 0) await somarCustoGratis(custo).catch(() => {});
  }
  return resultado;
}
