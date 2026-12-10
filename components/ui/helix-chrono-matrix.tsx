"use client";

import { Pause, Play } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Fibras em hélice que giram em 3D e reagem ao ponteiro (21st.dev, "helix-chrono-matrix"), já usado na Koda Admin,
 * adaptado à Aura: linhas na cor --helice-rgb (azul-claro no tema escuro, azul-forte no claro). Notas da versão anterior:
 * - monocromático: o fundo é a cor do menu grafite (--sidebar) e as linhas são brancas, nos dois temas;
 * - textos em pt-BR, botões com rótulo e tamanho de toque;
 * - parado para quem pede menos movimento, e pausado fora da tela ou com a aba escondida (economiza bateria);
 * - o conteúdo da tela vai em `children`, por cima do desenho.
 */

interface PontoFibra {
	vy: number;
	excitacao: number;
}

interface Anel {
	pontos: PontoFibra[];
	raio: number;
	deslocY: number;
	velocidade: number;
	angulo: number;
	harmonico: number;
}

interface Particula {
	anel: number;
	progresso: number;
	velocidade: number;
	tamanho: number;
}

export type Topologia = "HELICE" | "CAMADAS" | "FITAS";

const TOPOLOGIAS: { id: Topologia; rotulo: string }[] = [
	{ id: "HELICE", rotulo: "Hélice" },
	{ id: "CAMADAS", rotulo: "Camadas" },
	{ id: "FITAS", rotulo: "Fitas" },
];

export interface HelixChronoMatrixProps {
	/** Texto grande no centro (opcional). */
	titulo?: string;
	/** Mostra os botões de forma e de pausa. */
	controles?: boolean;
	/** Sem fundo próprio: desenha sobre o que estiver atrás (ex.: a faixa marinho do painel). */
	transparente?: boolean;
	/** Cor das linhas em "r, g, b". Sem ela, usa a variável CSS `--helice-rgb` do visual do cliente. */
	corLinha?: string;
	className?: string;
	children?: ReactNode;
}

const menosMovimento = () =>
	typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function HelixChronoMatrix({
	titulo,
	controles = true,
	transparente = false,
	corLinha,
	className,
	children,
}: HelixChronoMatrixProps) {
	const caixaRef = useRef<HTMLDivElement | null>(null);
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const [rodando, setRodando] = useState(() => !menosMovimento());
	const [topologia, setTopologia] = useState<Topologia>("HELICE");
	/** Na tela e com a aba à vista: só então anima. */
	const [visivel, setVisivel] = useState(true);

	const ponteiro = useRef({ x: -2000, y: -2000, alvoX: -2000, alvoY: -2000, raio: 220 });
	const aneis = useRef<Anel[]>([]);
	const particulas = useRef<Particula[]>([]);
	const tamanho = useRef({ largura: 0, altura: 0 });
	const transicao = useRef({ progresso: 1, de: "HELICE" as Topologia, para: "HELICE" as Topologia });
	const tempo = useRef(0);

	const montar = useCallback((largura: number, altura: number) => {
		const lista: Anel[] = [];
		const total = 28;
		for (let r = 0; r < total; r++) {
			const p = r / total;
			lista.push({
				pontos: Array.from({ length: 120 }, () => ({ vy: 0, excitacao: 0 })),
				raio: Math.min(largura, altura) * 0.35 * (0.4 + p * 0.6),
				deslocY: (p - 0.5) * (altura * 0.45),
				velocidade: (r % 2 === 0 ? 1 : -1) * (0.002 + p * 0.0025),
				angulo: (r * Math.PI) / total,
				harmonico: r * 0.2,
			});
		}
		aneis.current = lista;
		particulas.current = Array.from({ length: 45 }, () => ({
			anel: Math.floor(Math.random() * total),
			progresso: Math.random(),
			velocidade: (Math.random() * 0.003 + 0.001) * (Math.random() > 0.5 ? 1 : -1),
			tamanho: Math.random() * 1.5 + 1.5,
		}));
	}, []);

	// Tamanho do canvas acompanha a caixa (nitidez em telas de alta densidade, até 2×)
	useEffect(() => {
		const caixa = caixaRef.current;
		const canvas = canvasRef.current;
		const ctx = canvas?.getContext("2d", { alpha: transparente });
		if (!caixa || !canvas || !ctx) return;
		const obs = new ResizeObserver(([e]) => {
			const { width, height } = e.contentRect;
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			tamanho.current = { largura: width, altura: height };
			canvas.width = Math.floor(width * dpr);
			canvas.height = Math.floor(height * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			montar(width, height);
		});
		obs.observe(caixa);
		return () => obs.disconnect();
	}, [montar]);

	// Fora da tela ou com a aba escondida, para de desenhar
	useEffect(() => {
		const caixa = caixaRef.current;
		if (!caixa) return;
		let naTela = true;
		const atualizar = () => setVisivel(naTela && document.visibilityState === "visible");
		const obs = new IntersectionObserver(([e]) => {
			naTela = e.isIntersecting;
			atualizar();
		});
		obs.observe(caixa);
		document.addEventListener("visibilitychange", atualizar);
		return () => {
			obs.disconnect();
			document.removeEventListener("visibilitychange", atualizar);
		};
	}, []);

	const trocarTopologia = (nova: Topologia) => {
		if (nova === topologia) return;
		transicao.current = { progresso: 0, de: topologia, para: nova };
		setTopologia(nova);
	};

	useEffect(() => {
		const canvas = canvasRef.current;
		const ctx = canvas?.getContext("2d", { alpha: transparente });
		if (!canvas || !ctx) return;
		let quadro = 0;
		let contagem = 0;
		let fundo = "#18181b";
		let linha = corLinha ?? "255, 255, 255";

		const desenhar = (avancar: boolean) => {
			const { largura, altura } = tamanho.current;
			if (!largura || !altura) return;
			if (avancar) tempo.current += 0.012;
			const t = tempo.current;
			const p = ponteiro.current;
			const tr = transicao.current;
			if (avancar && tr.progresso < 1) tr.progresso = Math.min(1, tr.progresso + 0.05);
			p.x += (p.alvoX - p.x) * 0.1;
			p.y += (p.alvoY - p.y) * 0.1;

			// Fundo = cor do menu grafite da admin (mais escuro no tema escuro). Lida de tempos em tempos, não a cada quadro.
			if (contagem++ % 30 === 0) {
				const estilo = getComputedStyle(canvas);
				fundo = estilo.getPropertyValue("--sidebar").trim() || fundo;
				linha = corLinha ?? (estilo.getPropertyValue("--helice-rgb").trim() || linha);
			}
			if (transparente) ctx.clearRect(0, 0, largura, altura);
			else {
				ctx.fillStyle = fundo;
				ctx.fillRect(0, 0, largura, altura);
			}
			const cx = largura / 2;
			const cy = altura / 2;
			const suave = tr.progresso < 0.5 ? 2 * tr.progresso ** 2 : -1 + (4 - 2 * tr.progresso) * tr.progresso;

			for (let r = 0; r < aneis.current.length; r++) {
				const anel = aneis.current[r];
				if (avancar) anel.angulo += anel.velocidade;
				const n = anel.pontos.length;
				ctx.beginPath();
				let x0 = 0;
				let y0 = 0;
				let media = 0;
				for (let i = 0; i < n; i++) {
					const pt = anel.pontos[i];
					const teta = (i / n) * Math.PI * 2 + anel.angulo;
					const posicao = (modo: Topologia) => {
						let x = Math.cos(teta) * anel.raio;
						const z = Math.sin(teta) * anel.raio;
						let y = anel.deslocY;
						if (modo === "HELICE") y += Math.sin(teta * 2 + t * 2 + anel.harmonico) * 45;
						else if (modo === "CAMADAS") {
							x += Math.sin(y * 0.02 + t * 1.5) * 35;
							y += Math.cos(teta * 3 + t) * 30;
						} else {
							x *= 1 + Math.sin(teta * 4 + t * 1.2) * 0.15;
							y += Math.sin(x * 0.008 + t * 2) * 50;
						}
						return { x, y, z };
					};
					const a = posicao(tr.de);
					const b = posicao(tr.para);
					const x3 = a.x + (b.x - a.x) * suave;
					const y3 = a.y + (b.y - a.y) * suave;
					const z3 = a.z + (b.z - a.z) * suave;
					const escala = 600 / (550 + z3);
					const px = cx + x3 * escala;
					const py = cy + (y3 + pt.vy) * escala;
					const dist = Math.hypot(px - p.x, py - p.y);
					if (dist < p.raio && dist > 0) {
						const forca = 1 - dist / p.raio;
						pt.vy += (Math.sin(teta + t) * forca * 15 - pt.vy) * 0.1;
						pt.excitacao = Math.max(pt.excitacao, forca);
					} else pt.vy *= 0.92;
					pt.excitacao *= 0.92;
					media += pt.excitacao;
					if (i === 0) {
						x0 = px;
						y0 = py;
						ctx.moveTo(px, py);
					} else ctx.lineTo(px, py);
				}
				ctx.lineTo(x0, y0);
				media /= n;
				if (media > 0.05) {
					ctx.strokeStyle = `rgba(${linha}, ${Math.min(1, 0.4 + media * 0.6)})`;
					ctx.lineWidth = 1.2 + media * 1.5;
				} else {
					ctx.strokeStyle = `rgba(${linha}, ${(0.15 + (r / aneis.current.length) * 0.45) * 0.6})`;
					ctx.lineWidth = 0.75;
				}
				ctx.stroke();
			}

			// Pontos que correm pelas fibras: escuros, e brancos perto do ponteiro
			for (const pa of particulas.current) {
				if (avancar) pa.progresso = (pa.progresso + pa.velocidade + 1) % 1;
				const anel = aneis.current[pa.anel];
				if (!anel) continue;
				const n = anel.pontos.length;
				const exato = pa.progresso * n;
				const i1 = Math.floor(exato) % n;
				const i2 = (i1 + 1) % n;
				const mistura = exato - Math.floor(exato);
				const t1 = (i1 / n) * Math.PI * 2 + anel.angulo;
				const t2 = (i2 / n) * Math.PI * 2 + anel.angulo;
				const x3 = Math.cos(t1) * anel.raio + (Math.cos(t2) - Math.cos(t1)) * anel.raio * mistura;
				const z3 = Math.sin(t1) * anel.raio + (Math.sin(t2) - Math.sin(t1)) * anel.raio * mistura;
				const escala = 600 / (550 + z3);
				const px = cx + x3 * escala;
				const py = cy + anel.deslocY * escala;
				ctx.beginPath();
				ctx.arc(px, py, pa.tamanho * escala, 0, Math.PI * 2);
				ctx.fillStyle = Math.hypot(px - p.x, py - p.y) < p.raio ? `rgb(${linha})` : `rgba(${linha}, 0.35)`;
				ctx.fill();
				ctx.lineWidth = 0.5;
				ctx.strokeStyle = `rgba(${linha}, 0.4)`;
				ctx.stroke();
			}
		};

		if (!rodando || !visivel) {
			// Parado: um quadro só, para a cena não sumir
			quadro = requestAnimationFrame(() => desenhar(false));
			return () => cancelAnimationFrame(quadro);
		}
		const laco = () => {
			desenhar(true);
			quadro = requestAnimationFrame(laco);
		};
		quadro = requestAnimationFrame(laco);
		return () => cancelAnimationFrame(quadro);
	}, [rodando, visivel, transparente, corLinha]);

	const mover = (e: React.PointerEvent<HTMLDivElement>) => {
		const r = caixaRef.current?.getBoundingClientRect();
		if (!r) return;
		ponteiro.current.alvoX = e.clientX - r.left;
		ponteiro.current.alvoY = e.clientY - r.top;
	};
	const sair = () => {
		ponteiro.current.alvoX = -2000;
		ponteiro.current.alvoY = -2000;
	};

	return (
		<div
			ref={caixaRef}
			onPointerMove={mover}
			onPointerLeave={sair}
			className={cn(
				"relative isolate overflow-hidden",
				!transparente && "bg-navy",
				className,
			)}
		>
			<canvas ref={canvasRef} className="absolute inset-0 -z-10 block size-full" aria-hidden="true" />
			{titulo && (
				<p
					className="pointer-events-none absolute inset-0 -z-10 grid place-items-center font-mono text-6xl font-black uppercase tracking-tighter text-white/90 sm:text-7xl md:text-9xl"
					aria-hidden="true"
				>
					{titulo}
				</p>
			)}
			{children}
			{controles && (
				<div className="absolute right-4 bottom-4 z-10 flex items-center gap-2 font-mono text-[0.68rem]">
					<fieldset className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1 backdrop-blur-md">
						<legend className="sr-only">Forma do desenho</legend>
						{TOPOLOGIAS.map((m) => (
							<button
								key={m.id}
								type="button"
								onClick={() => trocarTopologia(m.id)}
								aria-pressed={topologia === m.id}
								className={cn(
									"min-h-8 rounded-lg px-2.5 tracking-wider uppercase outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/70",
									topologia === m.id ? "bg-white text-black" : "text-white/70 hover:text-white",
								)}
							>
								{m.rotulo}
							</button>
						))}
					</fieldset>
					<button
						type="button"
						onClick={() => setRodando((v) => !v)}
						aria-pressed={!rodando}
						aria-label={rodando ? "Pausar a animação" : "Animar"}
						className="flex min-h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-black/40 px-3 text-white/80 uppercase tracking-wider outline-none backdrop-blur-md transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
					>
						{rodando ? <Pause className="size-3" aria-hidden="true" /> : <Play className="size-3" aria-hidden="true" />}
						{rodando ? "Pausar" : "Animar"}
					</button>
				</div>
			)}
		</div>
	);
}


