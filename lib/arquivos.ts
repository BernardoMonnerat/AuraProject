/**
 * Tira o texto de arquivos enviados no chat (só servidor). A IA recebe o texto, não o arquivo.
 * Aceita: PDF, Word (.docx), Excel (.xlsx), CSV, TXT, Markdown, JSON e código-fonte comum.
 * Nada é gravado em disco; o arquivo vive só na memória durante o pedido.
 */
import "server-only";
import JSZip from "jszip";

export const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_CHARS = 120_000; // corta textos enormes (≈ 30 mil palavras)

export class ArquivoErro extends Error {
  constructor(public codigo: "tipo" | "grande" | "vazio" | "ilegivel") {
    super(codigo);
  }
}

const TEXTO = /\.(txt|md|markdown|csv|tsv|json|xml|html?|js|jsx|ts|tsx|py|java|c|cpp|cs|go|rb|php|sql|ya?ml|log|ini|toml|sh|css)$/i;

export function tipoDe(nome: string): "pdf" | "docx" | "xlsx" | "texto" | null {
  const n = nome.toLowerCase();
  if (n.endsWith(".pdf")) return "pdf";
  if (n.endsWith(".docx")) return "docx";
  if (n.endsWith(".xlsx")) return "xlsx";
  if (TEXTO.test(n)) return "texto";
  return null;
}

const xmlTexto = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Leitor mínimo de .xlsx: cada aba vira uma tabela CSV (valores, sem fórmulas). */
async function lerXlsx(buf: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buf);
  const ss = await zip.file("xl/sharedStrings.xml")?.async("string");
  const compartilhadas: string[] = [];
  if (ss) for (const si of ss.match(/<si>[\s\S]*?<\/si>/g) ?? []) compartilhadas.push(xmlTexto((si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, "")).join("")));
  const wb = (await zip.file("xl/workbook.xml")?.async("string")) ?? "";
  const nomes = [...wb.matchAll(/<sheet [^>]*name="([^"]*)"/g)].map((m) => xmlTexto(m[1]));
  const abas = Object.keys(zip.files).filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/.test(f)).sort((a, b) => parseInt(a.match(/\d+/)![0]) - parseInt(b.match(/\d+/)![0]));
  const partes: string[] = [];
  for (let i = 0; i < abas.length && i < 20; i++) {
    const xml = await zip.file(abas[i])!.async("string");
    const linhas: string[] = [];
    for (const row of xml.match(/<row[^>]*>[\s\S]*?<\/row>/g) ?? []) {
      const celulas: string[] = [];
      for (const c of row.match(/<c [^>]*?(?:\/>|>[\s\S]*?<\/c>)/g) ?? []) {
        const ref = c.match(/ r="([A-Z]+)\d+"/)?.[1] ?? "";
        const col = ref.split("").reduce((t, ch) => t * 26 + ch.charCodeAt(0) - 64, 0) - 1;
        const tipo = c.match(/ t="(\w+)"/)?.[1];
        const v = c.match(/<v>([\s\S]*?)<\/v>/)?.[1];
        const inline = c.match(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/)?.[1];
        let valor = tipo === "s" && v !== undefined ? compartilhadas[Number(v)] ?? "" : xmlTexto(inline ?? v ?? "");
        if (/[",\n]/.test(valor)) valor = `"${valor.replace(/"/g, '""')}"`;
        if (col >= 0 && col < 200) celulas[col] = valor;
      }
      linhas.push(Array.from(celulas, (x) => x ?? "").join(","));
      if (linhas.length >= 5_000) break;
    }
    partes.push(`## Aba: ${nomes[i] ?? `Aba ${i + 1}`}\n${linhas.join("\n")}`);
  }
  return partes.join("\n\n");
}

export async function extrairTexto(nome: string, buf: Buffer): Promise<{ texto: string; cortado: boolean }> {
  if (buf.length > MAX_BYTES) throw new ArquivoErro("grande");
  const tipo = tipoDe(nome);
  if (!tipo) throw new ArquivoErro("tipo");
  let texto = "";
  try {
    if (tipo === "pdf") {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(buf));
      const r = await extractText(pdf, { mergePages: false });
      texto = (r.text as string[]).map((t, i) => `[Página ${i + 1}]\n${t}`).join("\n\n");
    } else if (tipo === "docx") {
      const mammoth = await import("mammoth");
      texto = (await mammoth.extractRawText({ buffer: buf })).value;
    } else if (tipo === "xlsx") {
      texto = await lerXlsx(buf);
    } else {
      texto = new TextDecoder("utf-8", { fatal: false }).decode(buf);
    }
  } catch {
    throw new ArquivoErro("ilegivel");
  }
  // eslint-disable-next-line no-control-regex
  texto = texto.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim();
  if (!texto) throw new ArquivoErro("vazio");
  const cortado = texto.length > MAX_CHARS;
  return { texto: cortado ? texto.slice(0, MAX_CHARS) : texto, cortado };
}
