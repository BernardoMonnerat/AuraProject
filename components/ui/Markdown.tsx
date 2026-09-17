"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Renders model output. Model output is untrusted:
 * - raw HTML is never parsed (no rehype-raw), so <script> or <img onerror> arrive as text;
 * - react-markdown's default urlTransform drops javascript:, data:, vbscript: links;
 * - every link opens in a new tab with noopener/noreferrer and no referrer leak.
 */
const ALLOWED_PROTOCOLS = /^(https?:|mailto:|tel:)/i;

function SafeLink({ href, children }: { href?: string; children?: React.ReactNode }) {
  const safe = href && (ALLOWED_PROTOCOLS.test(href) || href.startsWith("#") || href.startsWith("/")) ? href : undefined;
  if (!safe) return <span>{children}</span>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  );
}

export default function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: SafeLink }} skipHtml>
      {children}
    </ReactMarkdown>
  );
}
