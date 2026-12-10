import type { ModelInfo } from "./stream";

export type Role = "user" | "assistant" | "system";

export interface MessageMeta {
  model?: ModelInfo;
  category?: string;
  mode?: "auto" | "fast" | "think" | "manual";
  reason?: string;
  latencyMs?: number;
  fallback?: boolean;
  /** Nomes dos arquivos enviados com a pergunta. */
  anexos?: string[];
  /** Fontes da busca na internet. */
  fontes?: { url: string; titulo: string }[];
  web?: boolean;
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
