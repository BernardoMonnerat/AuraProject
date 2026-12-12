/**
 * Tira o texto de arquivos enviados no chat (só servidor). A IA recebe o texto, não o arquivo.
 * Aceita: PDF, Word (.docx), Excel (.xlsx), CSV, TXT, Markdown, JSON e código-fonte comum.
 * Nada é gravado em disco; o arquivo vive só na memória durante o pedido.
 *
 * Bomba de zip: .docx e .xlsx são zips, e 10 MB compactados podem virar gigabytes. Antes de descompactar,
 * confere o tamanho que cada entrada declara (até 20 MB cada, 50 MB no total, 5 mil entradas); depois descompacta
 * contando os bytes de verdade e para no limite (o tamanho declarado pode mentir). O .docx só vai ao mammoth
 * depois dessa conferência.
 */
import "server-only";
import JSZip from "jszip";

export const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_CHARS = 120_000; // corta textos enormes (≈ 30 mil palavras)
/** Limites do conteúdo descompactado de .docx/.xlsx. */
const MAX_ENTRADA_DESCOMPACTADA = 20 * 1024 * 1024; // 20 MB por arquivo de dentro do zip
const MAX_TOTAL_DESCOMPACTADO = 50 * 1024 * 1024; // 50 MB somando todos
const MAX_ENTRADAS = 5_000;

export class ArquivoErro extends Error {
  constructor(public codigo: "tipo" | "grande" | "descompactado" | "vazio" | "ilegivel") {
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

/** Pedaço da API interna do JSZip usada aqui (não está nos tipos): tamanho declarado e leitura em pedaços. */
type EntradaInterna = {
  _data?: { uncompressedSize?: number };
  internalStream(tipo: "uint8array"): {
    on(evento: "data", fn: (pedaco: Uint8Array) => void): unknown;
    on(evento: "error", fn: (err: unknown) => void): unknown;
    on(evento: "end", fn: () => void): unknown;
    resume(): unknown;
    pause(): unknown;
  };
};

/** Abre o zip e recusa ("descompactado") se o conteúdo declarado passar dos limites, antes de descompactar qualquer coisa. */
async function abrirZip(buf: Buffer): Promise<JSZip> {
  const zip = await JSZip.loadAsync(buf);
  const entradas = Object.values(zip.files).filter((f) => !f.dir);
  if (entradas.length > MAX_ENTRADAS) throw new ArquivoErro("descompactado");
  let total = 0;
  for (const f of entradas) {
    const declarado = Number((f as unknown as EntradaInterna)._data?.uncompressedSize ?? 0);
    if (!Number.isFinite(declarado) || declarado < 0 || declarado > MAX_ENTRADA_DESCOMPACTADA) throw new ArquivoErro("descompactado");
    total += declarado;
    if (total > MAX_TOTAL_DESCOMPACTADO) throw new ArquivoErro("descompactado");
  }
  return zip;
}

/**
 * Descompacta uma entrada contando os bytes reais e para no limite (não confia no tamanho declarado).
 * `orcamento.restante` é o que ainda cabe no total do arquivo. Com `guardar` = false só mede (para o .docx).
 */
function descompactar(f: JSZip.JSZipObject, orcamento: { restante: number }, guardar: boolean): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const partes: Uint8Array[] = [];
    let lidos = 0;
    let fim = false;
    const stream = (f as unknown as EntradaInterna).internalStream("uint8array");
    stream.on("data", (pedaco) => {
      if (fim) return;
      lidos += pedaco.byteLength;
      orcamento.restante -= pedaco.byteLength;
      if (lidos > MAX_ENTRADA_DESCOMPACTADA || orcamento.restante < 0) {
        fim = true;
        stream.pause();
        reject(new ArquivoErro("descompactado"));
        return;
      }
      if (guardar) partes.push(pedaco);
    });
    stream.on("error", (err) => {
      if (fim) return;
      fim = true;
      reject(err);
    });
    stream.on("end", () => {
      if (fim) return;
      fim = true;
      resolve(Buffer.concat(partes));
    });
    stream.resume();
  });
}

async function textoDaEntrada(zip: JSZip, nome: string, orcamento: { restante: number }): Promise<string | undefined> {
  const f = zip.file(nome);
  if (!f) return undefined;
  return (await descompactar(f, orcamento, true)).toString("utf8");
}

/** .docx: confere o zip inteiro (declarado e real) e só então entrega ao mammoth, que descompacta de novo. */
async function lerDocx(buf: Buffer): Promise<string> {
  const zip = await abrirZip(buf);
  const orcamento = { restante: MAX_TOTAL_DESCOMPACTADO };
  for (const f of Object.values(zip.files)) if (!f.dir) await descompactar(f, orcamento, false);
  const mammoth = await import("mammoth");
  return (await mammoth.extractRawText({ buffer: buf })).value;
}

/** Leitor mínimo de .xlsx: cada aba vira uma tabela CSV (valores, sem fórmulas). */
async function lerXlsx(buf: Buffer): Promise<string> {
  const zip = await abrirZip(buf);
  const orcamento = { restante: MAX_TOTAL_DESCOMPACTADO };
  const ss = await textoDaEntrada(zip, "xl/sharedStrings.xml", orcamento);
  const compartilhadas: string[] = [];
  if (ss) for (const si of ss.match(/<si>[\s\S]*?<\/si>/g) ?? []) compartilhadas.push(xmlTexto((si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, "")).join("")));
  const wb = (await textoDaEntrada(zip, "xl/workbook.xml", orcamento)) ?? "";
  const nomes = [...wb.matchAll(/<sheet [^>]*name="([^"]*)"/g)].map((m) => xmlTexto(m[1]));
  const abas = Object.keys(zip.files).filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/.test(f)).sort((a, b) => parseInt(a.match(/\d+/)![0]) - parseInt(b.match(/\d+/)![0]));
  const partes: string[] = [];
  for (let i = 0; i < abas.length && i < 20; i++) {
    const xml = (await textoDaEntrada(zip, abas[i], orcamento)) ?? "";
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
      texto = await lerDocx(buf);
    } else if (tipo === "xlsx") {
      texto = await lerXlsx(buf);
    } else {
      texto = new TextDecoder("utf-8", { fatal: false }).decode(buf);
    }
  } catch (err) {
    if (err instanceof ArquivoErro) throw err; // "descompactado": o conteúdo passa dos limites
    throw new ArquivoErro("ilegivel");
  }
  // eslint-disable-next-line no-control-regex
  texto = texto.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim();
  if (!texto) throw new ArquivoErro("vazio");
  const cortado = texto.length > MAX_CHARS;
  return { texto: cortado ? texto.slice(0, MAX_CHARS) : texto, cortado };
}
