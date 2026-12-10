import { ERROR_INFO } from "./stream";
import type { TextoApp } from "./app-texto";

/**
 * Versão traduzida de describeError (lib/stream.ts) para a tela.
 * ERROR_INFO continua em inglês no servidor; aqui o título e a sugestão vêm de t.erros.
 * `mensagem`: texto extra a mostrar (ex.: a mensagem do servidor, só quando a tela está em inglês).
 */
export function descreverErro(t: TextoApp, code: string, mensagem?: string) {
  const info = ERROR_INFO[code] ?? ERROR_INFO.failed;
  const txt = t.erros[code] ?? t.erros.failed;
  const message = mensagem && mensagem.trim() ? mensagem : txt.titulo;
  return { code, title: txt.titulo, message, suggestion: txt.sugestao, retryable: info.retryable };
}

export type ErroTela = ReturnType<typeof descreverErro>;
