import AuraMark from "@/components/brand/AuraMark";
import Button from "@/components/ui/Button";

export const metadata = { title: "Not found — Aura" };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <AuraMark size={48} />
      <h1 className="mt-6 text-2xl font-semibold tracking-[-0.02em]">This page doesn’t exist</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">The link may be wrong, or the chat was deleted.</p>
      <div className="mt-6 flex gap-2">
        <Button href="/app">Open Aura</Button>
        <Button variant="secondary" href="/">
          Home
        </Button>
      </div>
    </main>
  );
}
