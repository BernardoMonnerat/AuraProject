/**
 * Vídeos, áudios e documentos dos projetos do Aura Code (armazenamento privado "code", só o servidor usa).
 * Caminho de cada arquivo: code/<projeto>/<id>.<ext>. O navegador envia direto para o armazenamento com um endereço de
 * uso único (/api/code/midia) e o site recebe links assinados de 1 hora (/s/...). Ninguém aponta para arquivo de outro
 * projeto: quem serve confere que o caminho começa com a pasta do próprio projeto.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export const BUCKET_CODE = "code";
export const pastaDoProjeto = (projeto: string) => `code/${projeto}`;
export const doProjeto = (caminho: string, projeto: string) => caminho.startsWith(`${pastaDoProjeto(projeto)}/`) && !caminho.includes("..");

/** Quanto o projeto já guardou (bytes e quantidade). */
export async function usoDoProjeto(admin: SupabaseClient, projeto: string) {
  let bytes = 0;
  let arquivos = 0;
  for (let offset = 0; offset < 5_000; offset += 1_000) {
    const { data, error } = await admin.storage.from(BUCKET_CODE).list(pastaDoProjeto(projeto), { limit: 1_000, offset });
    if (error) throw error;
    for (const f of data ?? []) {
      bytes += Number((f.metadata as { size?: number } | null)?.size ?? 0);
      arquivos++;
    }
    if (!data || data.length < 1_000) break;
  }
  return { bytes, arquivos };
}

/** Apaga todos os arquivos do projeto (ao apagar o projeto ou a conta). Falha só vai para o registro. */
export async function apagarMidiaDoProjeto(admin: SupabaseClient, projeto: string) {
  const nomes: string[] = [];
  for (let offset = 0; offset < 5_000; offset += 1_000) {
    const { data, error } = await admin.storage.from(BUCKET_CODE).list(pastaDoProjeto(projeto), { limit: 1_000, offset });
    if (error) return false;
    for (const f of data ?? []) if (f.id) nomes.push(`${pastaDoProjeto(projeto)}/${f.name}`);
    if (!data || data.length < 1_000) break;
  }
  for (let i = 0; i < nomes.length; i += 1_000) {
    const { error } = await admin.storage.from(BUCKET_CODE).remove(nomes.slice(i, i + 1_000));
    if (error) return false;
  }
  return true;
}

export async function linkDaMidia(admin: SupabaseClient, caminho: string, segundos = 3_600) {
  const { data } = await admin.storage.from(BUCKET_CODE).createSignedUrl(caminho, segundos);
  return data?.signedUrl ?? null;
}

export async function baixarMidia(admin: SupabaseClient, caminho: string) {
  const { data, error } = await admin.storage.from(BUCKET_CODE).download(caminho);
  return error || !data ? null : Buffer.from(await data.arrayBuffer());
}
