import Editor from "@/components/editor/Editor";

export const metadata = { title: "Editor · Studio", robots: { index: false } };

/** Editor de vídeo do Aura Studio (roda no navegador). */
export default function EditorPage() {
  return <Editor />;
}
