import "server-only";
import type { Lang } from "./idiomas";
import { tr } from "./i18n/frases";
import { CARENCIA_DIAS, COMISSAO, COOKIE_REF_DIAS, REGRAS_PADRAO, REPASSE_MINIMO } from "./afiliados";
import { EMPRESA_MIN_ASSENTOS, reais } from "./precos";

/** Textos da página de afiliados. Os números entre chaves vêm de lib/afiliados.ts: mudar a regra lá muda a página. */
const TEXTO = {
  pt: {
    metaT: "Programa de afiliados da Aura: ganhe {pct}% por cliente",
    metaD: "Divulgue o seu link da Aura e ganhe {pct}% do que cada pessoa indicada pagar, por até {meses} meses. Você recebe por Pix.",
    nome: "Afiliados",
    titulo: "Indique a Aura e ganhe {pct}% de cada pagamento",
    sub: "Você recebe um link só seu. Quando alguém assina o Pro ou o Business por ele, uma parte de cada pagamento dessa pessoa é sua, por até {meses} meses.",
    cta: "Quero ser afiliado",
    calcL: "Pessoas no Pro mensal pelo seu link",
    calcR: "por mês, enquanto elas continuarem assinando",
    calcN: "Exemplo com o preço de hoje, não é promessa de ganho. Vale por até {meses} meses para cada cliente.",
    comoT: "Como funciona",
    p1: "Crie o seu link",
    d1: "Entre na sua conta, escolha o seu código e aceite as regras. É grátis.",
    p2: "Divulgue para quem precisa",
    d2: "O link vale por {cookie} dias no aparelho de quem clicou. Quem criar a conta e assinar conta para você.",
    p3: "Receba por Pix",
    d3: "Cada comissão é liberada {dias} dias depois do pagamento. A partir de {min} liberados, o repasse vai para a sua chave Pix.",
    regrasT: "As regras, sem letra miúda",
    r1: "Você escolhe como ganhar: {pct}% de cada pagamento do plano (equipes de {n} pessoas ou mais, que já têm desconto: {emp}%) ou um valor fixo por assinante novo ({cpa} no Pro, {cpab} por pessoa no Business). Seu link e seu cupom contam do mesmo jeito.",
    r2: "Vale para os pagamentos feitos nos primeiros {meses} meses de cada cliente. Pacotes avulsos não geram comissão.",
    r3: "Se o pagamento for devolvido ou contestado, a comissão é cancelada. Se ela já tiver sido paga, é descontada do próximo repasse.",
    r4: "Você não ganha sobre a própria compra, nem sobre quem já era cliente ou já tinha conta há mais de {cookie} dias.",
    r5: "Avise que é publicidade (#publi ou \"link de indicação\"), como pede o CONAR. Mostre o que a Aura faz de verdade e não prometa ganho de dinheiro. Envio em massa, se passar pela Aura e anúncio pago com o nome da Aura sem autorização bloqueiam a conta e cancelam as comissões.",
    r6: "O repasse é feito só por Pix, então é preciso ter uma chave.",
  },
  en: {
    metaT: "Aura affiliate program: earn {pct}% per customer",
    metaD: "Share your Aura link and earn {pct}% of what each person you bring pays, for up to {meses} months. Paid by Pix.",
    nome: "Affiliates",
    titulo: "Recommend Aura and earn {pct}% of each payment",
    sub: "You get your own link. When someone subscribes to Pro or Business through it, you earn a share of each payment they make for up to {meses} months.",
    cta: "I want to be an affiliate",
    calcL: "People on the monthly Pro through your link",
    calcR: "per month, while they stay subscribed",
    calcN: "Example with the current price, not a promise of income. It counts for up to {meses} months per customer.",
    comoT: "How it works",
    p1: "Create your link",
    d1: "Sign in to your account, choose your code and accept the rules. It's free.",
    p2: "Share it with people who need it",
    d2: "The link is valid for {cookie} days on the device of whoever clicked. Anyone who creates an account and subscribes counts for you.",
    p3: "Receive by Pix",
    d3: "Each commission is released {dias} days after the payment. From {min} released, the transfer goes to your Pix key.",
    regrasT: "The rules, with no fine print",
    r1: "You choose how to earn: {pct}% of each plan payment (teams of {n} people or more, which already have a discount: {emp}%) or a fixed amount per new subscriber ({cpa} on Pro, {cpab} per person on Business). Your link and your coupon count the same way.",
    r2: "It counts for payments made in the first {meses} months of each customer. Extra packs do not generate commission.",
    r3: "If a payment is refunded or disputed, the commission is cancelled. If it had already been paid, it is deducted from the next transfer.",
    r4: "You do not earn on your own purchase, nor on people who were already customers or had an account for more than {cookie} days.",
    r5: "Say it is advertising (#ad or \"referral link\"). Show what Aura really does and do not promise income. Spam, posing as Aura and paid ads with the Aura name without permission block your account and cancel commissions.",
    r6: "The transfer is made only by Pix, so you need a Pix key.",
  },
};

export function textoAfiliados(lang: Lang): typeof TEXTO.en {
  const valores: Record<string, string | number> = {
    pct: COMISSAO.pct, emp: COMISSAO.pctEmpresa, meses: COMISSAO.meses, dias: CARENCIA_DIAS, cookie: COOKIE_REF_DIAS,
    n: EMPRESA_MIN_ASSENTOS, min: reais(REPASSE_MINIMO, lang),
    // Valores fixos da página: os padrão da tabela afiliado_regras. Mudou no painel? Atualize REGRAS_PADRAO também.
    cpa: reais(REGRAS_PADRAO.pro.cpa_centavos, lang), cpab: reais(REGRAS_PADRAO.business.cpa_centavos, lang),
  };
  const t = lang === "pt" ? TEXTO.pt : tr(lang, TEXTO.en);
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.replace(/\{(\w+)\}/g, (m, c) => String(valores[c] ?? m))])) as typeof TEXTO.en;
}
