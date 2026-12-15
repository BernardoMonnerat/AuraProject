import { leitura } from "@/lib/admin-api/guarda";
import { avaliacoes } from "@/lib/admin-api/leituras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Avaliações das respostas: totais por IA e comentários (?de=&ate= até 92 dias, ?nota=like|dislike, ?pagina=). Sem o texto da conversa. */
export const GET = leitura((c) => avaliacoes(c));
