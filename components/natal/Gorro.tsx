/** Gorro de Papai Noel em cima do símbolo da Aura (AuraMark). O tamanho e a posição vêm de quem usa. */
export default function Gorro({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 68 48" className={className} style={style} aria-hidden="true" focusable="false">
      <path d="M9 37C12 19 26 4 42 5c11 1 17 11 18 22-4-6-8-8-12-8 4 6 6 12 6 18z" fill="#c01f35" />
      <path d="M42 5c11 1 17 11 18 22-4-6-8-8-12-8-2-5-5-9-12-13 2-1 4-1 6-1z" fill="#8f1226" />
      <path d="M17 31c3-10 9-17 17-21" stroke="#ef7c83" strokeWidth="2" strokeLinecap="round" fill="none" opacity=".7" />
      <rect x="4" y="33" width="54" height="13" rx="6.500" fill="#fffaf0" />
      <path d="M9 42c8 2.500 36 2.500 45 0" stroke="#dccfb8" strokeWidth="1.500" strokeLinecap="round" fill="none" />
      <circle cx="60" cy="29" r="7" fill="#fffaf0" />
      <path d="M56 33c2 2 6 2 8 0" stroke="#dccfb8" strokeWidth="1.500" strokeLinecap="round" fill="none" />
    </svg>
  );
}
