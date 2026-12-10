import { Globe, LayoutTemplate, Smartphone, Image as ImageIcon, Megaphone, Presentation } from "lucide-react";
import { AuraCore } from "@/components/brand/AuraMark";
import Button from "@/components/ui/Button";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

export async function generateMetadata() {
  return { title: TEXTO_APP[await idiomaServidor()].titulos.criativo };
}

const TOOLS = [
  { icon: Globe, chave: "sites" },
  { icon: LayoutTemplate, chave: "lps" },
  { icon: Smartphone, chave: "apps" },
  { icon: ImageIcon, chave: "imagens" },
  { icon: Megaphone, chave: "marketing" },
  { icon: Presentation, chave: "apresentacoes" },
] as const;

/** Aura Creative: designed, not connected. Each tool arrives as its backend is wired. */
export default async function CreativePage() {
  const t = TEXTO_APP[await idiomaServidor()];
  return (
    <div className="mx-auto max-w-content px-5 py-10">
      <div className="flex items-center gap-4">
        <AuraCore size={56} />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tightest">{t.criativo.titulo}</h1>
            <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">{t.criativo.emBreve}</span>
          </div>
          <p className="mt-1 text-muted">{t.criativo.slogan}</p>
        </div>
      </div>
      <p className="mt-6 max-w-2xl text-[15px] leading-relaxed text-muted">
        {t.criativo.texto1} {t.criativo.texto2}
      </p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((f) => (
          <li key={f.chave} className="rounded-2xl border border-dashed border-line-strong p-5">
            <f.icon size={18} className="text-muted" aria-hidden="true" />
            <p className="mt-3 font-medium text-text/80">{t.criativo.ferramentas[f.chave].titulo}</p>
            <p className="mt-1 text-sm text-muted">{t.criativo.ferramentas[f.chave].texto}</p>
          </li>
        ))}
      </ul>
      <Button className="mt-8" variant="secondary" href="/app">
        {t.criativo.comecarChat}
      </Button>
    </div>
  );
}
