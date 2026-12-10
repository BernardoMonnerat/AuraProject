import { FolderKanban } from "lucide-react";
import Button from "@/components/ui/Button";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

export async function generateMetadata() {
  return { title: TEXTO_APP[await idiomaServidor()].titulos.projetos };
}

export default async function ProjectsPage() {
  const t = TEXTO_APP[await idiomaServidor()];
  return (
    <div className="mx-auto flex h-full max-w-chat flex-col items-center justify-center px-5 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-ink/[0.03]">
        <FolderKanban size={22} className="text-primary" aria-hidden="true" />
      </span>
      <div className="mt-5 flex items-center gap-2">
        <h1 className="text-2xl font-semibold tracking-tightest">{t.projetos.titulo}</h1>
        <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">{t.projetos.emBreve}</span>
      </div>
      <p className="mt-2 max-w-md text-muted">{t.projetos.texto}</p>
      <Button className="mt-8" variant="secondary" href="/app">
        {t.projetos.voltar}
      </Button>
    </div>
  );
}
