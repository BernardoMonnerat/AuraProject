import { tr } from "@/lib/i18n/frases";
import CorujaAura from "@/components/brand/CorujaAura";
import type { Lang } from "@/lib/idiomas";

/**
 * A coruja como guia da página (28/12): aparece entre as seções com uma frase curta, como quem acompanha a visita.
 * Só frases verdadeiras (grátis sem cartão, 7 dias de garantia, chat no canto da tela).
 */
const DICAS = {
  planos: {
    pt: "Gostou do que viu? Dá para começar grátis, sem cartão. E se assinar e não curtir, você tem 7 dias para pedir o dinheiro de volta.",
    en: "Like what you see? You can start for free, no card needed. And if you subscribe and don't love it, you have 7 days to get your money back.",
  },
  duvidas: {
    pt: "Ficou alguma dúvida? Me chame aqui no canto da tela: eu respondo na hora.",
    en: "Still have a question? Call me in the corner of the screen: I answer right away.",
  },
} as const;

export default function DicaCoruja({ lang, dica }: { lang: Lang; dica: keyof typeof DICAS }) {
  const texto = lang === "pt" ? DICAS[dica].pt : tr(lang, DICAS[dica].en);
  return (
    <div className="relative mx-auto flex max-w-3xl items-end justify-center gap-3 px-5 pb-2 pt-14 sm:gap-4">
      <CorujaAura tamanho={76} className="shrink-0 drop-shadow-[0_12px_24px_rgba(37,99,235,0.35)]" />
      <p className="dica-coruja relative mb-6 max-w-xl rounded-3xl rounded-bl-md border border-primary/20 bg-surface/90 px-5 py-3.5 text-[15px] leading-relaxed text-text shadow-elev backdrop-blur">
        {texto}
      </p>
    </div>
  );
}
