import type { ModelInfo } from "./stream";

export type Role = "user" | "assistant" | "system";

export interface MessageMeta {
  model?: ModelInfo;
  category?: string;
  mode?: "auto" | "fast" | "think" | "manual";
  /** Dificuldade que a Aura viu na mensagem (modo Auto). */
  nivel?: "leve" | "medio" | "top";
  reason?: string;
  latencyMs?: number;
  fallback?: boolean;
  /** Nomes dos arquivos enviados com a pergunta. */
  anexos?: string[];
  /** Fontes da busca na internet. */
  fontes?: { url: string; titulo: string }[];
  web?: boolean;
  /** Equipe de IAs: o que foi entendido, quem revisou e os ajustes aplicados. */
  equipe?: { entendi: string; revisor?: string; nota?: number; ajustes?: string[] };
  /** Só na tela, enquanto a resposta chega: etapa da equipe em andamento. */
  etapa?: { tipo: "revisando" | "reescrevendo" | "conector"; revisor: string } | null;
  /** Só na tela: ações em serviços conectados esperando a confirmação da pessoa. */
  acoes?: { token: string; servico: string; ferramenta: string; descricao: string; argumentos: Record<string, unknown> }[];
  /** Só na tela: serviços conectados que falharam nesta resposta. */
  conexoesFalharam?: string;
}

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  createdAt: string;
  meta?: MessageMeta;
}

export interface ChatRow {
  id: string;
  title: string;
  mode: string;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppUser {
  id: string;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
}
