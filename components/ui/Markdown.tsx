"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Renders model output. Model output is untrusted:
 * - raw HTML is never parsed (no rehype-raw), so <script> or <img onerror> arrive as text;
 * - react-markdown's default urlTransform drops javascript:, data:, vbscript: links;
 * - every link opens in a new tab with noopener/noreferrer and no referrer leak;
 * - images are NEVER loaded: `![alt](url)` becomes the alt text. An instruction hidden in a PDF or in a web result
 *   could make the AI "draw" an image whose URL carries the conversation, and the browser would send it the moment
 *   the answer appears (no click needed).
 */
const ALLOWED_PROTOCOLS = /^(https?:|mailto:|tel:)/i;

function safeHref(href?: string): string | undefined {
  return href && (ALLOWED_PROTOCOLS.test(href) || href.startsWith("#") || href.startsWith("/")) ? href : undefined;
}

function SafeLink({ href, children }: { href?: string; children?: React.ReactNode }) {
  const safe = safeHref(href);
  if (!safe) return <span>{children}</span>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  );
}

/**
 * Imagem vira só o texto alternativo (ou o nome do site), sem carregar nada. Não vira link porque a imagem pode estar
 * dentro de um link (`[![x](img)](url)`) e <a> dentro de <a> quebra a página; o endereço fica no title para consulta.
 */
function SafeImage({ src, alt }: { src?: string | Blob; alt?: string }) {
  const href = typeof src === "string" ? safeHref(src) : undefined;
  let rotulo = (alt ?? "").trim();
  if (!rotulo && href) {
    try {
      rotulo = new URL(href, "https://aura.invalid").hostname;
    } catch {
      rotulo = "";
    }
  }
  return <span title={href}>[{rotulo || "img"}]</span>;
}

export default function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: SafeLink, img: SafeImage }} skipHtml>
      {children}
    </ReactMarkdown>
  );
}
