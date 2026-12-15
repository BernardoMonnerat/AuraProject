import PainelAfiliados from "@/components/app/PainelAfiliados";

export const metadata = { title: "Afiliados · Painel", robots: { index: false } };

/** Repasses aos afiliados (só para os e-mails em STUDIO_ADMINS). */
export default function PainelAfiliadosPage() {
  return <PainelAfiliados />;
}
