import PainelStudio from "@/components/studio/PainelStudio";

export const metadata = { title: "Studio · Painel", robots: { index: false } };

/** Painel de custos do Studio (só para os e-mails em STUDIO_ADMINS). */
export default function PainelPage() {
  return <PainelStudio />;
}
