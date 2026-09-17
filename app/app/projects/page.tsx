import { FolderKanban } from "lucide-react";
import Button from "@/components/ui/Button";

export const metadata = { title: "Projects — Aura" };

export default function ProjectsPage() {
  return (
    <div className="mx-auto flex h-full max-w-chat flex-col items-center justify-center px-5 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-white/[0.03]">
        <FolderKanban size={22} className="text-primary" aria-hidden="true" />
      </span>
      <div className="mt-5 flex items-center gap-2">
        <h1 className="text-2xl font-semibold tracking-tightest">Projects</h1>
        <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">Coming soon</span>
      </div>
      <p className="mt-2 max-w-md text-muted">Group chats, files and instructions around one goal, and let every mind in Aura share the same context.</p>
      <Button className="mt-8" variant="secondary" href="/app">
        Back to chat
      </Button>
    </div>
  );
}
