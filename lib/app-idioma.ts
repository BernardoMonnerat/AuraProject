/**
 * Idioma da área logada (/app e /login). Fica num cookie: o site grava ao visitar "/" (pt) ou "/en" (en),
 * e a pessoa pode trocar em Configurações. Português é o padrão.
 */
export type IdiomaApp = "pt" | "en";
export const COOKIE_IDIOMA = "aura-idioma";
export const lerIdioma = (v: string | undefined | null): IdiomaApp => (v === "en" ? "en" : "pt");
export const gravarIdiomaNoNavegador = (i: IdiomaApp) => {
  document.cookie = `${COOKIE_IDIOMA}=${i}; path=/; max-age=31536000; samesite=lax`;
};
