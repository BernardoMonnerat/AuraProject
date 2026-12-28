import { createAdminClient } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/security";
import { ajudanteAura, ARQUIVO_REGRAS, CAMINHO_OK, ehImagem, extensao, injetarNoHead, paginaInicial, seloAura, TIPOS, ehMidia, lerMidia, MIDIA } from "@/lib/code";
import { doProjeto, linkDaMidia } from "@/lib/code-midia";
import { ajudanteEditor, numerar } from "@/lib/atelier";
import { projetoPorToken } from "@/lib/code-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string; caminho?: string[] }> };

/**
 * Serve os sites do Aura Code: /s/<slug>/... (publicado) e /s/r_<chave>/... (rascunho, usado na prévia do editor).
 *
 * Segurança: o código é de quem criou o site, então ele roda isolado da Aura. A CSP "sandbox" (sem allow-same-origin)
 * dá à página uma origem opaca: ela não lê cookies nem a sessão da Aura e as chamadas à API não levam a conta de
 * ninguém. Esta rota fica fora dos cabeçalhos gerais do site (next.config.ts), que proibiriam a moldura da prévia.
 */
export async function GET(req: Request, ctx: Ctx) {
  const { token, caminho = [] } = await ctx.params;
  if (!hit(`code-site:${clientIp(req)}`, 300, 60_000).ok) return new Response("Muitos acessos. Tente em 1 minuto.", { status: 429 });
  const p = await projetoPorToken(createAdminClient(), token);
  if (!p) return pagina404();

  const url = new URL(req.url);
  // Sem caminho: vai para a página inicial (com o nome do arquivo, para os links relativos funcionarem).
  if (caminho.length === 0) {
    const inicio = paginaInicial(p.arquivos);
    if (!inicio) return pagina404();
    return Response.redirect(`${url.origin}/s/${token}/${inicio}`, 307);
  }
  let arquivo: string;
  try {
    arquivo = caminho.map(decodeURIComponent).join("/");
  } catch {
    return new Response("Não encontrado", { status: 404 }); // endereço com % quebrado
  }
  if (!CAMINHO_OK.test(arquivo) || arquivo === ARQUIVO_REGRAS || p.arquivos[arquivo] === undefined) return pagina404();

  const ext = extensao(arquivo);
  let corpo = p.arquivos[arquivo];
  // Vídeo, áudio ou documento: vai para um link assinado do armazenamento (só se for deste projeto).
  if (ehMidia(arquivo)) {
    const m = lerMidia(corpo);
    if (m?.onde === "local") return new Response(new Uint8Array(Buffer.from(m.base64, "base64")), { headers: { "Content-Type": MIDIA[ext] ?? "application/octet-stream", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox; default-src 'none'", "Cache-Control": "no-store" } });
    const admin = createAdminClient();
    const link = m && admin && doProjeto(m.caminho, p.id) ? await linkDaMidia(admin, m.caminho) : null;
    if (!link) return pagina404();
    return new Response(null, { status: 302, headers: { Location: link, "Cache-Control": "private, max-age=600", "Referrer-Policy": "no-referrer" } });
  }
  if (ext === "html") {
    // Rascunho: elementos numerados e aviso de erros, para a edição visual (só funciona dentro do editor).
    if (!p.publicado) corpo = injetarNoHead(numerar(corpo), ajudanteEditor(arquivo));
    corpo = injetarNoHead(corpo, ajudanteAura(`${url.origin}/api/code/dados/${token}`));
    if (p.publicado) corpo = corpo.replace(/<\/body>/i, (m) => seloAura(url.origin) + m);
  }

  return new Response(ehImagem(arquivo) ? new Uint8Array(Buffer.from(corpo, "base64")) : corpo, {
    headers: {
      "Content-Type": TIPOS[ext] ?? "text/plain; charset=utf-8",
      "Content-Security-Policy": [
        "sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads",
        `default-src ${url.origin} https: data: blob: 'unsafe-inline' 'unsafe-eval'`,
        `connect-src ${url.origin} https:`,
        // A prévia aparece dentro do editor da Aura; o site publicado pode ser aberto direto.
        p.publicado ? "frame-ancestors *" : "frame-ancestors 'self'",
        "base-uri 'none'",
        "object-src 'none'",
      ].join("; "),
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": p.publicado ? "public, max-age=60" : "no-store",
      ...(p.publicado ? {} : { "X-Robots-Tag": "noindex, nofollow" }),
    },
  });
}

function pagina404() {
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Não encontrado</title><body style="font-family:system-ui;display:grid;place-items:center;min-height:90vh;color:#334"><div style="text-align:center"><h1>Site não encontrado</h1><p>Este endereço não existe ou saiu do ar.</p></div></body>`,
    { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'", "X-Robots-Tag": "noindex" } },
  );
}
