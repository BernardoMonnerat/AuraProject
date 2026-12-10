/**
 * Todo o texto da área logada (/app, /login), em português (padrão) e inglês.
 * Componentes de cliente: const t = useT() (components/app/Idioma.tsx).
 * Páginas de servidor: const t = TEXTO_APP[await idiomaServidor()] (lib/app-idioma-servidor.ts).
 */
const pt = {
  geral: {
    carregando: "Carregando…",
  },
};

export type TextoApp = typeof pt;

const en: TextoApp = {
  geral: {
    carregando: "Loading…",
  },
};

export const TEXTO_APP = { pt, en } as const;
