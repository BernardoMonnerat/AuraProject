/** O layout raiz declara pt-BR; nesta rota o idioma do documento passa a ser inglês. */
export default function LayoutEn({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: 'document.documentElement.lang="en"' }} />
      {children}
    </>
  );
}
