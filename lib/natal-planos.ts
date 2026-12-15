import { idioma, type Lang } from "./idiomas";
import { NATAL_FIM } from "./natal";

/** Frases da promoção perto dos preços (vão para o navegador: por isso ficam fora de natal-texto.ts). */
const T: Record<string, { selo: string; ate: string; renova: string }> = {
  pt: { selo: "Natal: {pct}% de desconto", ate: "Preços de Natal para compras feitas até {data}.", renova: "No cartão, a assinatura feita no Natal renova pelo mesmo valor." },
  en: { selo: "Christmas: {pct}% off", ate: "Christmas prices for purchases made until {data}.", renova: "By card, a subscription started at Christmas renews at the same price." },
  es: { selo: "Navidad: {pct}% de descuento", ate: "Precios de Navidad para compras hechas hasta el {data}.", renova: "Con tarjeta, la suscripción hecha en Navidad se renueva al mismo precio." },
  fr: { selo: "Noël : {pct} % de remise", ate: "Prix de Noël pour les achats effectués jusqu'au {data}.", renova: "Par carte, un abonnement pris à Noël se renouvelle au même prix." },
  de: { selo: "Weihnachten: {pct} % Rabatt", ate: "Weihnachtspreise für Käufe bis {data}.", renova: "Mit Karte verlängert sich ein zu Weihnachten abgeschlossenes Abo zum gleichen Preis." },
  it: { selo: "Natale: {pct}% di sconto", ate: "Prezzi di Natale per gli acquisti fatti fino al {data}.", renova: "Con la carta, l'abbonamento fatto a Natale si rinnova allo stesso prezzo." },
  ru: { selo: "Рождество: скидка {pct}%", ate: "Праздничные цены действуют для покупок до {data}.", renova: "При оплате картой подписка, оформленная на праздники, продлевается по той же цене." },
  ar: { selo: "عيد الميلاد: خصم {pct}%", ate: "أسعار عيد الميلاد للمشتريات حتى {data}.", renova: "عند الدفع بالبطاقة، يتجدد الاشتراك الذي بدأ في العيد بالسعر نفسه." },
  zh: { selo: "圣诞优惠：立减 {pct}%", ate: "圣诞价格适用于 {data} 前的购买。", renova: "使用银行卡时，圣诞期间开通的订阅将按同样价格续费。" },
  ja: { selo: "クリスマス{pct}%オフ", ate: "クリスマス価格は{data}までの購入が対象です。", renova: "カード払いの場合、期間中に始めた契約は同じ価格で更新されます。" },
};

/** Último dia da promoção escrito no idioma: "31 de dezembro", "December 31". */
export const diaFinal = (lang: Lang | string) =>
  new Intl.DateTimeFormat(idioma(lang as Lang).tag, { day: "numeric", month: "long", timeZone: "America/Sao_Paulo" }).format(NATAL_FIM - 1);

export function natalPlanos(lang: Lang | string) {
  const t = T[lang] ?? T.en;
  return { selo: (pct: number) => t.selo.replace("{pct}", String(pct)), ate: t.ate.replace("{data}", diaFinal(lang)), renova: t.renova };
}
