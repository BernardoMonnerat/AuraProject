import ChatView from "@/components/app/ChatView";

export const metadata = { title: "Chat" };

/** Novo chat. Aceita ?q= para chegar com a pergunta já escrita (ex.: vindo do chat do site). */
export default async function NewChatPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <ChatView chatId={null} initialMessages={[]} initialInput={typeof q === "string" ? q.slice(0, 4000) : ""} />;
}
