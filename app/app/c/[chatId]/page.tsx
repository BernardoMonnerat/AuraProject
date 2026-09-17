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

  const { data: rows } = await supabase
    .from("messages")
    .select("id, role, content, created_at, provider, model, route_category")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: true })
    .limit(200);

  const messages: ChatMessage[] = (rows ?? []).map((r) => {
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
            }
          : undefined,
    };
  });

  return <ChatView chatId={chat.id} initialMessages={messages} initialMode={chat.mode} />;
}
