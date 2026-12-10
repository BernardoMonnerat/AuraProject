import "server-only";
import { cookies } from "next/headers";
import { COOKIE_IDIOMA, lerIdioma, type IdiomaApp } from "./app-idioma";

/** Idioma da área logada no servidor (páginas e layouts). */
export async function idiomaServidor(): Promise<IdiomaApp> {
  return lerIdioma((await cookies()).get(COOKIE_IDIOMA)?.value);
}
