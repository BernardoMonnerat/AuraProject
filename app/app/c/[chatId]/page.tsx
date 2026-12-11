import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ChatView from "@/components/app/ChatView";
import { getModelByOpenRouterId } from "@/lib/models";
import { isUuid } from "@/lib/utils";
import type { ChatMessage } from "@/lib/types";

export default async function ChatPage({ params }: { params: Promise<{ chatId: string }> }) {
  const { chatId } = await params;
  if (!isUuid(chatId)) notFound();

  const supabase = await createClient();
  const { data: chat } = await supabase.from("chats").select("id, title, mode").eq("id", chatId).maybeSingle();
  if (!chat) notFound();

  type Linha = { id: string; role: string; content: string; created_at: string; provider: string | null; model: string | null; route_category: string | null; meta?: { anexos?: { nome: string }[]; fontes?: { url: string; titulo: string }[]; equipe?: { entendi: string; revisor?: string; nota?: number; ajustes?: string[] } } | null };
  const buscar = (colunas: string) => supabase.from("messages").select(colunas).eq("chat_id", chatId).order("created_at", { ascending: true }).limit(200);
  let { data: rows, error } = await buscar("id, role, content, created_at, provider, model, route_category, meta");
  if (error) ({ data: rows } = await buscar("id, role, content, created_at, provider, model, route_category")); // banco sem a coluna "meta" ainda

  const messages: ChatMessage[] = ((rows ?? []) as unknown as Linha[]).map((r) => {
    const m = r.model ? getModelByOpenRouterId(r.model) : undefined;
    return {
      id: r.id,
      role: r.role as ChatMessage["role"],
      content: r.content,
      createdAt: r.created_at,
      meta:
        r.role === "assistant"
          ? {
              model: m
                ? { id: m.id, label: m.label, openRouterId: m.openRouterId, provider: m.provider, providerLabel: m.providerLabel }
                : r.model
                  ? { id: r.model, label: r.model, openRouterId: r.model, provider: r.provider ?? "openrouter", providerLabel: r.provider ?? "Provider" }
                  : undefined,
              category: r.route_category ?? undefined,
              mode: chat.mode === "auto" ? "auto" : chat.mode === "fast" ? "fast" : chat.mode === "think" ? "think" : "manual",
              fontes: r.meta?.fontes?.length ? r.meta.fontes : undefined,
              equipe: r.meta?.equipe?.entendi ? r.meta.equipe : undefined,
            }
          : r.meta?.anexos?.length
            ? { anexos: r.meta.anexos.map((a) => a.nome) }
            : undefined,
    };
  });

  return <ChatView chatId={chat.id} initialMessages={messages} initialMode={chat.mode} />;
}
