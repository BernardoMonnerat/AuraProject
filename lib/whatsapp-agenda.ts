/**
 * Agenda pelo WhatsApp: "Aura, coloque este compromisso na minha agenda".
 * Funções puras (sem rede): reconhecer o pedido, conferir o que a IA extraiu e montar o arquivo de calendário (.ics),
 * que abre no app de agenda do celular (Google Agenda, Calendário do iPhone, Outlook) com um toque.
 */

/** Pedido de agenda? (palavras de marcar/lembrar; o resto segue para a conversa normal). */
export function pareceAgenda(texto: string): boolean {
  const t = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return (
    /\b(agenda|agendar|agende|calendario|lembrete|me lembr[ae]|lembrar|marcar|marque|compromisso)\b/.test(t) ||
    /\b(calendar|schedule|remind me|add (it|this) to my)\b/.test(t)
  );
}

export type Evento = {
  titulo: string;
  data: string; // AAAA-MM-DD
  hora: string | null; // HH:MM (null = dia inteiro)
  duracaoMin: number;
  local: string | null;
  lembreteMin: number;
};

const limpo = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Confere o JSON que a IA devolveu. Sem título ou sem data válida → null (a Aura pergunta o que falta). */
export function lerEvento(v: unknown): Evento | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const titulo = limpo(o.titulo, 120);
  const data = limpo(o.data, 10);
  if (!titulo || !/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(Date.parse(data + "T12:00:00Z"))) return null;
  const horaBruta = limpo(o.hora, 5);
  const hora = /^([01]\d|2[0-3]):[0-5]\d$/.test(horaBruta) ? horaBruta : null;
  const num = (x: unknown, min: number, max: number, padrao: number) => {
    const n = Math.round(Number(x));
    return Number.isFinite(n) && n >= min && n <= max ? n : padrao;
  };
  return {
    titulo,
    data,
    hora,
    duracaoMin: num(o.duracao_min, 5, 24 * 60, 60),
    local: limpo(o.local, 160) || null,
    lembreteMin: num(o.lembrete_min, 0, 7 * 24 * 60, 30),
  };
}

/** Escapa texto para o formato iCalendar (vírgula, ponto e vírgula, barra e quebra de linha). */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const dois = (n: number) => String(n).padStart(2, "0");
const utc = (d: Date) =>
  `${d.getUTCFullYear()}${dois(d.getUTCMonth() + 1)}${dois(d.getUTCDate())}T${dois(d.getUTCHours())}${dois(d.getUTCMinutes())}00Z`;

/**
 * Arquivo .ics de um evento. Horário de Brasília (UTC−3, sem horário de verão desde 2019), convertido para UTC:
 * o celular mostra no fuso de quem abre.
 */
export function montarIcs(e: Evento, uid: string, agora = new Date()): string {
  const linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Aura//WhatsApp//PT", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT", `UID:${uid}@aura`, `DTSTAMP:${utc(agora)}`];
  if (e.hora) {
    const inicio = new Date(`${e.data}T${e.hora}:00-03:00`);
    const fim = new Date(inicio.getTime() + e.duracaoMin * 60_000);
    linhas.push(`DTSTART:${utc(inicio)}`, `DTEND:${utc(fim)}`);
  } else {
    const d = new Date(`${e.data}T12:00:00Z`);
    const prox = new Date(d.getTime() + 86_400_000);
    const dia = (x: Date) => `${x.getUTCFullYear()}${dois(x.getUTCMonth() + 1)}${dois(x.getUTCDate())}`;
    linhas.push(`DTSTART;VALUE=DATE:${dia(d)}`, `DTEND;VALUE=DATE:${dia(prox)}`);
  }
  linhas.push(`SUMMARY:${esc(e.titulo)}`);
  if (e.local) linhas.push(`LOCATION:${esc(e.local)}`);
  linhas.push("DESCRIPTION:Criado pela Aura no WhatsApp");
  if (e.lembreteMin > 0) linhas.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.titulo)}`, `TRIGGER:-PT${e.lembreteMin}M`, "END:VALARM");
  linhas.push("END:VEVENT", "END:VCALENDAR");
  // O padrão pede linhas de no máximo 75 bytes; títulos e locais já vêm curtos, mas dobra por garantia.
  return linhas.map(dobrar).join("\r\n") + "\r\n";
}

function dobrar(linha: string): string {
  if (Buffer.byteLength(linha) <= 75) return linha;
  const partes: string[] = [];
  let atual = "";
  for (const ch of linha) {
    if (Buffer.byteLength(atual + ch) > (partes.length ? 74 : 75)) {
      partes.push(atual);
      atual = "";
    }
    atual += ch;
  }
  partes.push(atual);
  return partes.join("\r\n ");
}

const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** Data de hoje em Brasília (AAAA-MM-DD) e o dia da semana, para a IA entender "sexta que vem". */
export function hojeBrasilia(agora = new Date()): { data: string; semana: string } {
  const d = new Date(agora.getTime() - 3 * 3_600_000);
  return { data: d.toISOString().slice(0, 10), semana: SEMANA[d.getUTCDay()] };
}

/** Resposta curta que confirma o que foi marcado. */
export function confirmacao(e: Evento): string {
  const d = new Date(`${e.data}T12:00:00Z`);
  const quando = `${SEMANA[d.getUTCDay()]}, ${dois(d.getUTCDate())}/${dois(d.getUTCMonth() + 1)}` + (e.hora ? ` às ${e.hora.replace(":00", "h").replace(":", "h")}` : " (dia inteiro)");
  return [
    "Feito! ✅",
    `*${e.titulo}*`,
    `📅 ${quando}`,
    e.local ? `📍 ${e.local}` : "",
    e.lembreteMin > 0 && e.hora ? `🔔 Aviso ${e.lembreteMin} min antes` : "",
    "",
    "Anotei nas suas tarefas da Aura. Toque no arquivo acima para pôr na agenda do celular.",
  ]
    .filter((l, i, a) => l !== "" || (i > 0 && a[i - 1] !== ""))
    .join("\n");
}
