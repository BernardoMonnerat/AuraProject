/** Nível de IA de cada pedido no Aura Code (Atelier e WhatsApp). */
import { nivelDaTarefa } from "@/lib/router";
import type { Nivel } from "@/lib/models";
import type { ModoCode } from "@/lib/code-servidor";
import { ehImagem, ehMidia, tipoDaMidia, type Arquivos } from "@/lib/code";

/**
 * Aura Auto no Atelier: conversar e pedidos pequenos vão para uma IA leve; criar e mudar o site, para uma intermediária;
 * sistemas grandes, ou quando a mesma correção falhou, para a top. A pessoa também pode escolher a IA.
 */
export function nivelDoPedido(pedido: string, modo: ModoCode, vazio: boolean, tentativa: boolean): Nivel {
  if (tentativa) return "top";
  // A primeira versão do site é a que mais importa: sai da IA top (o diretor criativo já planejou tudo).
  if (vazio && modo === "criar") return "top";
  if (modo === "conversar") return "leve";
  const n = nivelDaTarefa(pedido, "coding");
  if (n === "top" || /\b(sistema|painel|admin|loja|login|agenda|agendamento|kanban|dashboard|system|store|booking)\b/i.test(pedido) && pedido.length > 280) return "top";
  if (!vazio && pedido.length < 70 && /\b(cor|cores|fonte|texto|título|titulo|botão|botao|tamanho|maior|menor|negrito|color|font|text|title|button|bigger|smaller|bold)\b/i.test(pedido)) return "leve";
  return "medio";
}


/** O projeto inteiro em texto, para a IA ler. Fotos vão só pelo nome (o conteúdo não serve para a IA). */
export function projetoEmTexto(a: Arquivos) {
  const nomes = Object.keys(a).sort();
  if (!nomes.length) return "The project is empty: create it from scratch.";
  const fotos = nomes.filter(ehImagem);
  const midias = nomes.filter(ehMidia);
  const texto = nomes.filter((n) => !ehImagem(n) && !ehMidia(n));
  return (
    `Current project files (${nomes.length}):\n` +
    texto.map((n) => `<arquivo caminho="${n}">\n${a[n]}</arquivo>`).join("\n") +
    (fotos.length ? `\nThe person's photos in the project (use these paths): ${fotos.join(", ")}` : "") +
    (midias.length ? `\nThe person's videos, audio and documents in the project (use these paths): ${midias.map((m) => `${m} (${tipoDaMidia(m)})`).join(", ")}` : "")
  );
}

