/** Colinas com neve, pinheiros, uma casa acesa e a Aura-árvore no meio: fecha todas as páginas, em cima do rodapé. */
function Pinheiro({ x, y, s, neve = true }: { x: number; y: number; s: number; neve?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-3" y="-8" width="6" height="12" className="fill-[#5b4028]" />
      <path d="M0-96 18-62H9L27-34H15L34-6H-34L-15-34H-27L-9-62H-18Z" className="fill-[#17573f] dark:fill-[#0f4231]" />
      {neve && <path d="M0-96 10-77C6-74 3-79 0-76-3-79-6-74-10-77ZM-18-62-13-71C-9-66-5-70-2-66L-9-62ZM27-34 20-45C15-41 10-44 6-39L15-34ZM-34-6-26-18C-18-12-12-17-5-11L-12-6Z" className="fill-white dark:fill-[#cfe3da]" />}
    </g>
  );
}

const ATRAS: [number, number, number][] = [[60, 150, 0.6], [118, 142, 0.78], [300, 122, 0.56], [352, 120, 0.7], [520, 136, 0.5], [890, 138, 0.52], [1010, 126, 0.72], [1066, 124, 0.58], [1290, 136, 0.66], [1352, 142, 0.84]];
const FRENTE: [number, number, number][] = [[26, 206, 1.15], [196, 190, 0.95], [1180, 188, 1], [1404, 204, 1.2]];
const LUZES: [number, number, string][] = [[-8, -86, "#f2c14e"], [6, -70, "#e0384b"], [-13, -52, "#f7f0df"], [14, -44, "#f2c14e"], [-20, -22, "#e0384b"], [2, -28, "#f2c14e"], [22, -16, "#f7f0df"]];

export default function Paisagem({ arvore = true }: { arvore?: boolean }) {
  return (
    <div className="pointer-events-none relative -mb-px h-[150px] overflow-hidden sm:h-[230px]" aria-hidden="true">
      <svg viewBox="0 0 1440 240" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <path d="M0 150C180 96 330 108 520 134S900 152 1060 122 1330 112 1440 148V240H0Z" className="fill-[#dfeae8] dark:fill-[#1b4a3c]" />
        {ATRAS.map(([x, y, s]) => <Pinheiro key={x} x={x} y={y} s={s} />)}
        {/* Casa */}
        <g transform="translate(424 128)">
          <path d="M-30 0v-34L0-60l30 26V0Z" className="fill-[#8c4a34] dark:fill-[#6b3626]" />
          <path d="M-38-30 0-64 38-30 30-28 0-54-30-28Z" className="fill-white dark:fill-[#cfe3da]" />
          <rect x="14" y="-64" width="9" height="18" className="fill-[#6b3626]" />
          <rect x="-20" y="-28" width="14" height="13" rx="1" fill="#ffd98a" className="natal-brilho" />
          <rect x="6" y="-28" width="14" height="28" rx="1" className="fill-[#4d2419]" />
        </g>
        <path d="M0 196C220 132 470 168 720 176S1220 140 1440 190V240H0Z" className="fill-[#eef4f1] dark:fill-[#235a49]" />
        {FRENTE.map(([x, y, s]) => <Pinheiro key={x} x={x} y={y} s={s} />)}
        {/* Árvore grande, com luzes e estrela (fora da tela de entrada, onde o formulário fica por cima) */}
        {arvore && (
          <g transform="translate(720 208)">
            <ellipse rx="92" ry="12" fill="#f2c14e" opacity=".22" />
            <Pinheiro x={0} y={0} s={1.75} neve={false} />
            <g transform="scale(1.75)">
              {LUZES.map(([x, y, c], i) => <circle key={i} cx={x * 0.9} cy={y + 8} r="2.600" fill={c} className="natal-brilho" style={{ animationDelay: `${-i * 0.4}s` }} />)}
              <path d="M0-109 3.600-100.500 12.600-100 5.700-94.200 8-85.500 0-90.400-8-85.500-5.700-94.200-12.600-100-3.600-100.500Z" fill="#f2c14e" />
            </g>
          </g>
        )}
        <path d="M0 226C300 196 560 214 760 214S1240 204 1440 224V240H0Z" className="fill-white dark:fill-[#0b211b]" />
      </svg>
    </div>
  );
}
