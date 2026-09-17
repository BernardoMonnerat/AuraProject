import ChatView from "@/components/app/ChatView";

export const metadata = { title: "Aura" };

export default function NewChatPage() {
  return <ChatView chatId={null} initialMessages={[]} />;
}
