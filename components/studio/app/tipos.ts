import type { ModeloStudioId, OcasiaoId, VozId } from "@/lib/studio";

export type Video = {
  id: string; modelo: string; pedido: string; duracao: number; formato: string; som: boolean; creditos: number;
  status: "fila" | "gerando" | "pronto" | "erro" | "demo"; video: string | null; erro: string | null; criado: string; comImagem: boolean;
  grupo: string | null; origem: string | null; tipo: string; guardado: boolean;
};
export type ProjetoP = {
  id: string; titulo: string; formato: string; status: "gerando" | "montando" | "pronto" | "erro" | "demo"; etapa: string; criado: string; creditos: number;
  video: string | null; erro: string | null; avisos: string[]; cenas: number; duracao: number; guardado: boolean;
};
export type Marca = { id: string; nome: string; contato: string | null; cor: string; cor2: string; logo: string | null };
export type Estado = {
  logado: boolean; demo: boolean; saldo?: number; gratis?: boolean; plano?: { id: string; nome: string; renova: string | null; ciclo: string } | null;
  limiteMarcas?: number; videos?: Video[]; projetos?: ProjetoP[]; marcas?: Marca[]; perfil?: { codigo: string; avisar: boolean } | null; faltaBanco?: boolean;
};
export type Item = { tipo: "clipe"; v: Video } | { tipo: "projeto"; p: ProjetoP };
export type CenaEd = { chave: string; ocasiao: OcasiaoId; modelo: ModeloStudioId; pedido: string; duracao: number; usaFoto: boolean };
/** Acabamento como a tela guarda (liga/desliga + texto). */
export type ExtrasEd = { legenda: boolean; narracaoOn: boolean; narracao: string; voz: VozId; musicaOn: boolean; musica: string; telaFinal: boolean };
export const EXTRAS_VAZIOS: ExtrasEd = { legenda: true, narracaoOn: false, narracao: "", voz: "Wise_Woman", musicaOn: true, musica: "", telaFinal: false };
export const extrasApi = (e: ExtrasEd, temFala = false) => ({
  legenda: e.legenda,
  narracao: !temFala && e.narracaoOn && e.narracao.trim() ? e.narracao.trim() : null,
  voz: e.voz,
  musica: !temFala && e.musicaOn ? e.musica.trim() || "upbeat modern pop, warm and positive" : null,
  telaFinal: e.telaFinal,
});
export const pendente = (s: string) => s === "fila" || s === "gerando" || s === "montando";
