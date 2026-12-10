import { Building2, Code2, GraduationCap, Megaphone, Scale, type LucideIcon } from "lucide-react";
import type { SegmentoId } from "@/lib/rotas";

export const ICONE_SEGMENTO: Record<SegmentoId, LucideIcon> = {
  advogados: Scale,
  marketing: Megaphone,
  programadores: Code2,
  estudantes: GraduationCap,
  empresas: Building2,
};
