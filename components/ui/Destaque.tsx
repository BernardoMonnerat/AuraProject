import type { ReactNode } from "react";

/**
 * Coloca as últimas palavras de um título em destaque (degradê + fonte serifada, classe .text-gradient).
 * Títulos curtos (até 3 palavras) destacam só a última; os outros, as duas últimas.
 */
export function destacar(texto: string, palavras?: number): ReactNode {
  const partes = texto.trim().split(/\s+/);
  if (partes.length < 2) return <span className="text-gradient">{texto}</span>;
  const n = Math.min(palavras ?? (partes.length <= 3 ? 1 : 2), partes.length - 1);
  return (
    <>
      {partes.slice(0, -n).join(" ")} <span className="text-gradient">{partes.slice(-n).join(" ")}</span>
    </>
  );
}
