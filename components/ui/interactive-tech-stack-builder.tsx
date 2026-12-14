"use client";

/**
 * Interactive Tech Stack Builder (21st.dev, "LegoOnboarding"), adaptado para a Aura:
 * - as peças vêm por props (ícones do lucide, cores, textos); o padrão é genérico e em inglês;
 * - usa o pacote `motion` (já no projeto, mesma API do framer-motion);
 * - pinos e cores gerados a partir de uma cor só (paleta azul do site), base em azul-marinho;
 * - sem alert(): o botão final vira link (`ctaHref`) e há "Encaixar tudo" / "Recomeçar";
 * - sem min-h-screen, respeita quem pede menos movimento, anuncia as peças encaixadas para leitores de tela.
 */
import { useEffect, useMemo, useRef, useState, type ComponentType, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useAnimation, useMotionTemplate, useMotionValue, type MotionValue } from "motion/react";
import { Building2, RotateCcw, Wand2 } from "lucide-react";

const GRID = { STUD_WIDTH: 65, ROW_HEIGHT: 80, MAX_ROWS: 20, COLS: 6, APEX_HEIGHT: 150 };

export type PecaLego = {
  id: string;
  nome: string;
  /** O problema que a peça resolve, mostrado quando ela é encaixada. */
  resolve: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  /** 2 ou 4 pinos (a base tem 6). */
  studs: 2 | 4;
  cor: string;
};

export type TextosLego = {
  base: string;
  vazio: string;
  progresso: (n: number, total: number) => string;
  encaixar: (nome: string) => string;
  soltar: (nome: string) => string;
  tudo: string;
  recomecar: string;
  continuar: string;
  resolvidos: string;
  dica: string;
};

const TEXTOS_EN: TextosLego = {
  base: "Your company",
  vazio: "Pick the pieces",
  progresso: (n, t) => `${n} of ${t} pieces`,
  encaixar: (n) => `Snap ${n} onto your company`,
  soltar: (n) => `Remove ${n}`,
  tudo: "Snap everything",
  recomecar: "Start over",
  continuar: "See plans",
  resolvidos: "Solved",
  dica: "Click a piece to snap it in.",
};

const escurecer = (c: string, p: number) => `color-mix(in srgb, ${c} ${100 - p}%, black)`;
const clarear = (c: string, p: number) => `color-mix(in srgb, ${c} ${100 - p}%, white)`;

function Pino({ cor, yOffset = 0 }: { cor: string; yOffset?: number }) {
  return (
    <div className="relative flex flex-1 items-end justify-center" style={{ transform: `translateY(${yOffset}px)` }}>
      <div className="absolute bottom-[-3px] left-1/2 z-0 h-[10px] w-[75%] -translate-x-1/2 rounded-[50%]" style={{ background: "radial-gradient(ellipse, rgba(0,10,40,0.6) 0%, transparent 70%)" }} />
      <div className="relative z-10" style={{ width: "72%", maxWidth: 42, marginBottom: -1 }}>
        <div
          className="relative w-full overflow-hidden"
          style={{ height: 16, borderRadius: "50% / 20%", background: `linear-gradient(90deg, ${escurecer(cor, 45)} 0%, ${escurecer(cor, 20)} 25%, ${cor} 50%, ${escurecer(cor, 20)} 75%, ${escurecer(cor, 45)} 100%)` }}
        >
          <div className="absolute left-[20%] top-0 h-full w-[25%]" style={{ background: "linear-gradient(to right, transparent, rgba(255,255,255,0.25), transparent)" }} />
        </div>
        <div
          className="absolute left-0 flex w-full items-center justify-center overflow-hidden rounded-[50%]"
          style={{
            top: -8,
            height: 16,
            background: `linear-gradient(135deg, ${clarear(cor, 45)} 0%, ${clarear(cor, 15)} 40%, ${cor} 70%, ${escurecer(cor, 15)} 100%)`,
            boxShadow: "inset 0px 2px 4px rgba(255,255,255,0.6), inset 0px -2px 4px rgba(0,0,0,0.2), 0px 1px 1px rgba(0,0,0,0.4)",
            borderTop: "1px solid rgba(255,255,255,0.6)",
          }}
        >
          <span className="pointer-events-none select-none text-[10px] font-black tracking-widest" style={{ color: "rgba(0,0,0,0.15)", textShadow: "0px 1px 0px rgba(255,255,255,0.6)", transform: "scaleY(0.55) translateY(-1px)" }}>
            A
          </span>
        </div>
      </div>
    </div>
  );
}

function Bloco({
  mouseX,
  mouseY,
  cor,
  studs = 0,
  pinoCor,
  esconder = [],
  className = "",
  children,
}: {
  mouseX: MotionValue<number>;
  mouseY: MotionValue<number>;
  cor: string;
  studs?: number;
  pinoCor?: string;
  esconder?: number[];
  className?: string;
  children: ReactNode;
}) {
  const brilho = useMotionTemplate`radial-gradient(circle 120px at ${mouseX}% ${mouseY}%, rgba(255,255,255,0.25), transparent)`;
  return (
    <div className={`relative w-full ${className}`}>
      <div className="relative w-full" style={{ height: 19, background: clarear(cor, 15), boxShadow: "inset 0px 0px 4px rgba(0,0,0,0.28)", borderRadius: "4px 4px 0 0" }}>
        {studs > 0 && (
          <div className="absolute bottom-full left-0 flex w-full">
            {Array.from({ length: studs }, (_, i) => (esconder.includes(i) ? <div key={i} className="flex-1" /> : <Pino key={i} cor={pinoCor ?? cor} yOffset={12} />))}
          </div>
        )}
      </div>
      <div className="relative w-full overflow-hidden border-x border-black/5" style={{ background: `linear-gradient(180deg, ${cor} 0%, ${escurecer(cor, 15)} 50%, ${escurecer(cor, 30)} 100%)`, boxShadow: "inset 0px 2px 6px rgba(255,255,255,0.47)" }}>
        <motion.div className="pointer-events-none absolute inset-0 z-20 opacity-60" style={{ background: brilho }} />
        <div className="relative z-30">{children}</div>
      </div>
      <div className="relative w-full" style={{ height: 15, background: escurecer(cor, 45), boxShadow: "inset 0px 2px 4px rgba(0,0,0,0.15)", borderRadius: "0 0 4px 4px" }} />
    </div>
  );
}

function PecaBloco({
  peca,
  esconder = [],
  rotulo,
  onClick,
  animando,
  inicio,
  mouseX,
  mouseY,
  onFim,
}: {
  peca: PecaLego;
  esconder?: number[];
  rotulo: string;
  onClick: (e: MouseEvent) => void;
  animando?: boolean;
  inicio?: DOMRect | null;
  mouseX: MotionValue<number>;
  mouseY: MotionValue<number>;
  onFim?: () => void;
}) {
  const largura = peca.studs * GRID.STUD_WIDTH;
  const compacta = peca.studs <= 2;
  const ref = useRef<HTMLDivElement>(null);
  const fimRef = useRef(onFim);
  fimRef.current = onFim;

  // O pulo em arco do lugar de origem até o encaixe (do componente original).
  useEffect(() => {
    if (!animando || !inicio || !ref.current) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      fimRef.current?.();
      return;
    }
    const fim = ref.current.getBoundingClientRect();
    const dx = inicio.left - fim.left;
    const dy = inicio.top - fim.top;
    const topo = Math.min(dy, 0) - GRID.APEX_HEIGHT;
    const a = ref.current.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(1, 1)`, offset: 0 },
        { transform: `translate(${dx}px, ${dy}px) scale(1.1, 0.85)`, offset: 0.15 },
        { transform: `translate(${dx * 0.75}px, ${dy + (topo - dy) * 0.5}px) scale(0.9, 1.15)`, offset: 0.35 },
        { transform: `translate(${dx * 0.5}px, ${topo}px) scale(1, 1)`, offset: 0.55 },
        { transform: `translate(${dx * 0.25}px, ${topo * 0.5}px) scale(0.9, 1.15)`, offset: 0.75 },
        { transform: "translate(0px, 0px) scale(1.15, 0.85)", offset: 0.9 },
        { transform: "translate(0px, 0px) scale(1, 1)", offset: 1 },
      ],
      { duration: 1200, easing: "cubic-bezier(0.25, 1, 0.5, 1)", fill: "both" },
    );
    a.onfinish = () => fimRef.current?.();
    return () => a.cancel();
  }, [animando, inicio]);

  const Icone = peca.icon;
  return (
    <div ref={ref} className="lego-peca relative z-50" style={{ width: largura }}>
      <button
        type="button"
        onClick={onClick}
        aria-label={rotulo}
        className="group relative w-full shrink-0 rounded-lg text-left transition-all duration-200 hover:-translate-y-1.5 focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-300 active:scale-95"
      >
        <div className="pointer-events-none absolute inset-0 z-30 rounded-lg bg-white/0 transition-colors group-hover:bg-white/10" />
        <Bloco mouseX={mouseX} mouseY={mouseY} cor={peca.cor} studs={peca.studs} esconder={esconder}>
          <div className={`flex h-[60px] w-full items-center ${compacta ? "gap-2 px-2.5" : "gap-3 px-4"}`}>
            <div className={`flex shrink-0 items-center justify-center bg-black/20 shadow-inner ${compacta ? "h-7 w-7 rounded-md" : "h-9 w-9 rounded-lg"}`}>
              <Icone size={compacta ? 16 : 20} className="text-white drop-shadow-sm" />
            </div>
            <span className={`truncate font-bold tracking-wide text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)] ${compacta ? "text-[13px]" : "text-[16px]"}`}>{peca.nome}</span>
          </div>
        </Bloco>
      </button>
    </div>
  );
}

export interface LegoOnboardingProps {
  pecas: PecaLego[];
  textos?: Partial<TextosLego>;
  ctaHref?: string;
  /** Conteúdo à esquerda, acima das peças soltas (título, texto). */
  cabecalho?: ReactNode;
  className?: string;
}

export default function LegoOnboarding({ pecas, textos, ctaHref = "#", cabecalho, className = "" }: LegoOnboardingProps) {
  const t = { ...TEXTOS_EN, ...textos };
  const [encaixadas, setEncaixadas] = useState<string[]>([]);
  const [animando, setAnimando] = useState<Record<string, DOMRect>>({});
  const controls = useAnimation();
  const mouseX = useMotionValue(50);
  const mouseY = useMotionValue(50);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const mover = (e: PointerEvent) => {
    mouseX.set((e.clientX / window.innerWidth) * 100);
    mouseY.set((e.clientY / window.innerHeight) * 100);
  };

  const tremer = (atraso: number) => {
    timers.current.push(window.setTimeout(() => void controls.start({ y: [0, 10, -3, 0], transition: { duration: 0.4, times: [0, 0.4, 0.7, 1], ease: "easeInOut" } }), atraso));
  };

  const alternar = (id: string, e: MouseEvent) => {
    if (animando[id]) return;
    const el = (e.currentTarget as HTMLElement).closest(".lego-peca");
    if (!el) return;
    setAnimando((p) => ({ ...p, [id]: el.getBoundingClientRect() }));
    setEncaixadas((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    tremer(1080);
  };

  // "Encaixar tudo": uma peça por vez, para ver cada pulo.
  const encaixarTudo = () => {
    const faltam = pecas.filter((p) => !encaixadas.includes(p.id));
    faltam.forEach((p, i) => {
      timers.current.push(
        window.setTimeout(() => {
          const el = document.querySelector<HTMLElement>(`[data-peca-solta="${p.id}"] .lego-peca`);
          const r = el?.getBoundingClientRect();
          if (r) setAnimando((a) => ({ ...a, [p.id]: r }));
          setEncaixadas((e) => (e.includes(p.id) ? e : [...e, p.id]));
          tremer(1080);
        }, i * 450),
      );
    });
  };

  const recomecar = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setAnimando({});
    setEncaixadas([]);
  };

  const listaEncaixadas = encaixadas.map((id) => pecas.find((p) => p.id === id)!).filter(Boolean);
  const soltas = pecas.filter((p) => !encaixadas.includes(p.id));

  // Grade 2D: cada peça vai para a primeira fileira com espaço contínuo.
  const { grade, posicionadas } = useMemo(() => {
    const g: (string | null)[][] = [];
    const pos = listaEncaixadas.map((m) => {
      let linha = -1;
      let col = -1;
      for (let r = 0; r < GRID.MAX_ROWS && linha === -1; r++) {
        if (!g[r]) g[r] = Array(GRID.COLS).fill(null);
        let seguidas = 0;
        for (let c = 0; c < GRID.COLS; c++) {
          if (!g[r][c]) {
            seguidas++;
            if (seguidas === m.studs) {
              linha = r;
              col = c - m.studs + 1;
              break;
            }
          } else seguidas = 0;
        }
      }
      if (linha === -1) {
        linha = 0;
        col = 0;
      } else for (let i = 0; i < m.studs; i++) g[linha][col + i] = m.id;
      return { peca: m, linha, col };
    });
    return { grade: g, posicionadas: pos };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encaixadas.join(",")]);

  const pinosBaseEscondidos: number[] = [];
  grade[0]?.forEach((id, i) => {
    if (id && !animando[id]) pinosBaseEscondidos.push(i);
  });
  const alturaTorre = posicionadas.length ? (Math.max(...posicionadas.map((m) => m.linha)) + 1) * GRID.ROW_HEIGHT : 0;
  const fimAnimacao = (id: string) =>
    setAnimando((p) => {
      const n = { ...p };
      delete n[id];
      return n;
    });

  return (
    <div onPointerMove={mover} className={`relative w-full select-none ${className}`}>
      <div className="relative z-10 flex w-full flex-col items-center justify-center gap-8 lg:flex-row lg:items-end lg:gap-20">
        <div className="flex w-full max-w-[520px] flex-1 flex-col justify-center">
          {cabecalho}
          <div className={`relative z-20 mt-8 flex flex-wrap ${soltas.length ? "min-h-[160px]" : ""} justify-center gap-x-5 gap-y-8 pt-3 lg:justify-start`}>
            {soltas.map((p) => (
              <div key={p.id} data-peca-solta={p.id}>
                <PecaBloco
                  peca={p}
                  rotulo={t.encaixar(p.nome)}
                  mouseX={mouseX}
                  mouseY={mouseY}
                  animando={!!animando[p.id]}
                  inicio={animando[p.id] ?? null}
                  onFim={() => fimAnimacao(p.id)}
                  onClick={(e) => alternar(p.id, e)}
                />
              </div>
            ))}
            {soltas.length === 0 && <p className="self-center text-sm text-muted">✓ {t.progresso(pecas.length, pecas.length)}</p>}
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-2 lg:justify-start">
            {soltas.length > 0 && (
              <button type="button" onClick={encaixarTudo} className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-medium hover:bg-primary/20">
                <Wand2 size={14} aria-hidden="true" /> {t.tudo}
              </button>
            )}
            {encaixadas.length > 0 && (
              <button type="button" onClick={recomecar} className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm text-muted hover:text-text">
                <RotateCcw size={14} aria-hidden="true" /> {t.recomecar}
              </button>
            )}
          </div>
          {soltas.length > 0 && <p className="mt-3 text-center text-xs text-muted lg:text-left">{t.dica}</p>}
        </div>

        <div className="flex w-full flex-col items-center gap-8 lg:w-auto">
          <div className="flex origin-bottom scale-[0.78] flex-col items-center sm:scale-[0.85] lg:scale-100">
            <motion.div animate={controls} className="relative w-[390px] rounded-xl shadow-[0_25px_60px_-15px_rgba(37,99,235,0.55)] transition-[margin] duration-700 ease-out" style={{ marginTop: alturaTorre }}>
              <div className="absolute left-0 z-20 h-0 w-full" style={{ bottom: "calc(100% - 14px)" }}>
                {posicionadas.map(({ peca, linha, col }) => {
                  const esconder: number[] = [];
                  if (grade[linha + 1]) {
                    for (let i = 0; i < peca.studs; i++) {
                      const acima = grade[linha + 1][col + i];
                      if (acima && !animando[acima]) esconder.push(i);
                    }
                  }
                  return (
                    <div key={peca.id} className="absolute" style={{ bottom: linha * GRID.ROW_HEIGHT, left: col * GRID.STUD_WIDTH, zIndex: linha * 10 }}>
                      <PecaBloco
                        peca={peca}
                        esconder={esconder}
                        rotulo={t.soltar(peca.nome)}
                        mouseX={mouseX}
                        mouseY={mouseY}
                        animando={!!animando[peca.id]}
                        inicio={animando[peca.id] ?? null}
                        onFim={() => fimAnimacao(peca.id)}
                        onClick={(e) => alternar(peca.id, e)}
                      />
                    </div>
                  );
                })}
              </div>
              <Bloco mouseX={mouseX} mouseY={mouseY} cor="#1e3a8a" pinoCor="#3b82f6" studs={6} esconder={pinosBaseEscondidos} className="relative z-10">
                <div className="flex items-center gap-4 px-5 py-4 pt-5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/25 shadow-inner">
                    <Building2 size={22} className="text-white drop-shadow-md" aria-hidden="true" />
                  </div>
                  <div className="text-white drop-shadow-md">
                    <p className="truncate text-[17px] font-bold tracking-wide">{t.base}</p>
                    <p className="mt-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-sky-200/90" aria-live="polite">
                      {listaEncaixadas.length === 0 ? t.vazio : t.progresso(listaEncaixadas.length, pecas.length)}
                    </p>
                  </div>
                </div>
              </Bloco>
            </motion.div>
          </div>

          <div className="flex min-h-[7rem] w-full max-w-[390px] flex-col items-center gap-3">
            {listaEncaixadas.length > 0 && (
              <ul className="w-full space-y-1 text-sm" aria-label={t.resolvidos}>
                <AnimatePresence initial={false}>
                  {listaEncaixadas.slice(-3).map((p) => (
                    <motion.li key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex gap-2 text-muted">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: p.cor }} aria-hidden="true" />
                      <span>
                        <strong className="text-text">{p.nome}:</strong> {p.resolve}
                      </span>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
            <AnimatePresence>
              {listaEncaixadas.length > 0 && (
                <motion.a
                  href={ctaHref}
                  initial={{ opacity: 0, y: 20, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -20, scale: 0.9 }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="rounded-xl bg-primary px-8 py-3 font-medium tracking-wide text-white shadow-lg shadow-blue-600/30 hover:brightness-110"
                >
                  {t.continuar} →
                </motion.a>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

export { LegoOnboarding as Component };
