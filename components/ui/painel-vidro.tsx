'use client';

// Peças visuais reaproveitadas do modelo "glassy-dashboard" (21st.dev), traduzidas e
// adaptadas para o relatório de origem dos leads.
import { Fragment, useEffect, useId, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, X } from 'lucide-react';

export type Tom = 'coral' | 'ink' | 'teal' | 'ochre';
type Formato = 'numero' | 'pct';
const nf = new Intl.NumberFormat('pt-BR');
export const fmtNum = (v: number) => nf.format(Math.round(v));
export const fmtPct = (v: number) => `${v.toFixed(1).replace('.', ',')}%`;
const formatos: Record<Formato, (v: number) => string> = { numero: fmtNum, pct: fmtPct };

/** Número que "conta" na animação de entrada (o GSAP lê data-gd-count). */
export function Contador({ valor, formato = 'numero' }: { valor: number; formato?: Formato }) {
  const t = formatos[formato](valor);
  return <><span data-gd-count={valor} data-format={formato} aria-hidden="true">{t}</span><span className="gd-sr">{t}</span></>;
}
export const formatarContador = (el: HTMLElement, v: number) => { el.textContent = formatos[(el.dataset.format as Formato) ?? 'numero'](v) };

export function Legenda({ itens }: { itens: { label: string; tom: Tom }[] }) {
  return <div className="gd-legend">{itens.map(({ label, tom }) => <span key={label}><i data-tone={tom} aria-hidden="true" />{label}</span>)}</div>;
}

export function Painel({ titulo, subtitulo, acao, className = '', id, children }: { titulo: string; subtitulo?: string; acao?: ReactNode; className?: string; id?: string; children: ReactNode }) {
  return <section className={`gd-panel ${className}`} data-gd-enter id={id}>
    <header className="gd-panel-head"><div><h2>{titulo}</h2>{subtitulo && <p>{subtitulo}</p>}</div>{acao}</header>
    {children}
  </section>;
}

export function Metrica({ titulo, icone, valor, formato, variacao, detalhe, tom, ruimSeSobe }: {
  titulo: string; icone: ReactNode; valor: number; formato?: Formato; variacao?: number | null; detalhe?: string; tom?: 'teal' | 'coral'; ruimSeSobe?: boolean;
}) {
  const temVar = variacao != null && Number.isFinite(variacao);
  const ruim = temVar && (ruimSeSobe ? variacao! > 0 : variacao! < 0);
  return <article className="gd-metric" data-tone={tom} data-gd-enter>
    <div className="gd-metric-head"><span>{titulo}</span><span className="gd-metric-icon" aria-hidden="true">{icone}</span></div>
    <strong className="gd-metric-value"><Contador valor={valor} formato={formato} /></strong>
    <div className="gd-metric-caption">
      {temVar && <span className="gd-delta" data-attention={ruim}>
        {variacao! < 0 ? <ArrowDownRight aria-hidden="true" /> : <ArrowUpRight aria-hidden="true" />}
        {formato === 'pct' ? `${variacao! > 0 ? '+' : ''}${variacao!.toFixed(1).replace('.', ',')} pts` : `${variacao! > 0 ? '+' : ''}${fmtNum(variacao!)}`}
      </span>}
      <span>{detalhe ?? 'vs semana anterior'}</span>
    </div>
  </article>;
}

export function Selo({ texto, tom }: { texto: string; tom: 'teal' | 'coral' | 'ink' }) {
  return <span className="gd-status" data-state={tom}><i aria-hidden="true" />{texto}</span>;
}

/** Barras empilhadas (do modelo). */
export function GraficoBarras({ itens, rotulos, tons, titulo }: { itens: { label: string; baixo: number; cima: number }[]; rotulos: [string, string]; tons: [Tom, Tom]; titulo: string }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const max = Math.max(1, ...itens.map(i => i.baixo + i.cima)) * 1.11;
  const sel = ativo === null ? undefined : itens[ativo];
  return <figure className="gd-stack" aria-label={titulo}>
    <div className="gd-stack-meta">
      <Legenda itens={rotulos.map((label, i) => ({ label, tom: tons[i] }))} />
      {sel && <span className="gd-chart-readout">{sel.label} · {fmtNum(sel.baixo)} {rotulos[0].toLowerCase()} · {fmtNum(sel.cima)} {rotulos[1].toLowerCase()}</span>}
    </div>
    <div className="gd-stack-plot" style={{ '--gd-series-count': itens.length } as CSSProperties} onMouseLeave={() => setAtivo(null)}>
      {itens.map((it, i) => <button type="button" className="gd-stack-column" key={it.label}
        aria-label={`${it.label}: ${fmtNum(it.baixo)} ${rotulos[0]}, ${fmtNum(it.cima)} ${rotulos[1]}`} aria-pressed={ativo === i}
        onFocus={() => setAtivo(i)} onBlur={() => setAtivo(null)} onMouseEnter={() => setAtivo(i)} onClick={() => setAtivo(i)}>
        <span className="gd-stack-track" aria-hidden="true">
          <span className="gd-stack-bar" style={{ height: `${(it.baixo + it.cima) / max * 100}%` }}>
            <i data-tone={tons[1]} style={{ flexGrow: it.cima }} />
            <i data-tone={tons[0]} style={{ flexGrow: it.baixo }} />
          </span>
        </span>
        <span className="gd-stack-label" aria-hidden="true">{it.label}</span>
      </button>)}
    </div>
  </figure>;
}

type Ponto = [number, number];
const curva = (ps: Ponto[]) => ps.reduce((p, [x, y], i) => {
  if (i === 0) return `M ${x} ${y}`;
  const [px, py] = ps[i - 1]; const m = (x + px) / 2;
  return `${p} C ${m} ${py}, ${m} ${y}, ${x} ${y}`;
}, '');

/** Linha de % por semana com a linha da meta (adaptado do gráfico de receita do modelo). */
export function GraficoLinha({ rotulos, valores, meta, nome }: { rotulos: string[]; valores: number[]; meta: number; nome: string }) {
  const fillId = `fill-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [ativo, setAtivo] = useState<number | null>(null);
  const H = 204, W = 600;
  const min = Math.max(0, Math.floor(Math.min(...valores, meta) / 10) * 10 - 5);
  const max = 100;
  const y = (v: number) => H - (v - min) / (max - min) * H;
  const pts: Ponto[] = valores.map((v, i) => [i * W / Math.max(1, valores.length - 1), y(v)]);
  const linha = curva(pts);
  const ticks = [max, min + (max - min) * .75, min + (max - min) * .5, min + (max - min) * .25, min];
  const p = ativo === null ? undefined : pts[ativo];
  return <figure className="gd-revenue-chart" aria-label={nome}>
    <div className="gd-revenue-main">
      <div className="gd-chart-y" aria-hidden="true">{ticks.map(t => <span key={t}>{Math.round(t)}%</span>)}</div>
      <div className="gd-line-plot" onMouseLeave={() => setAtivo(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--gd-teal)" stopOpacity=".28" /><stop offset="1" stopColor="var(--gd-teal)" stopOpacity=".02" />
          </linearGradient></defs>
          {ticks.map((_, i) => <line className="gd-grid-line" key={i} x1="0" x2={W} y1={H * i / 4} y2={H * i / 4} />)}
          <line x1="0" x2={W} y1={y(meta)} y2={y(meta)} stroke="var(--gd-ochre)" strokeWidth="2" strokeDasharray="7 5" vectorEffect="non-scaling-stroke" />
          <g className="gd-line-reveal">
            {pts.length > 1 && <path d={`${linha} L ${W} ${H} H 0 Z`} fill={`url(#${fillId})`} />}
            <path className="gd-chart-path" data-tone="teal" d={linha} />
          </g>
          {p && <g><line className="gd-line-cursor" x1={p[0]} x2={p[0]} y1="0" y2={H} /><circle cx={p[0]} cy={p[1]} r="4" fill="var(--gd-teal)" /></g>}
        </svg>
        <div className="gd-chart-zones">
          {rotulos.map((r, i) => <button type="button" key={r} aria-label={`Semana de ${r}: ${fmtPct(valores[i])}`} aria-pressed={ativo === i}
            onFocus={() => setAtivo(i)} onBlur={() => setAtivo(null)} onMouseEnter={() => setAtivo(i)} onClick={() => setAtivo(i)} />)}
        </div>
        {ativo !== null && <div className="gd-line-tooltip" style={{ '--gd-tooltip-x': `${ativo / Math.max(1, rotulos.length - 1) * 100}%` } as CSSProperties}>
          <strong>Semana de {rotulos[ativo]}</strong>
          <span>Origem certa <b>{fmtPct(valores[ativo])}</b></span>
          <span>Meta <b>{meta}%</b></span>
        </div>}
      </div>
    </div>
    <div className="gd-chart-axis" aria-hidden="true">{rotulos.map(r => <span key={r}>{r}</span>)}</div>
  </figure>;
}

/** Rosca (do gráfico de dispositivos do modelo). */
export function Rosca({ partes, total, rotuloTotal }: { partes: { label: string; valor: number; tom: Tom }[]; total: number; rotuloTotal: string }) {
  const maskId = `ring-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [ativo, setAtivo] = useState<number | null>(null);
  const mix = partes.map(p => total ? p.valor / total * 100 : 0);
  return <div className="gd-device">
    <div className="gd-device-ring">
      <svg viewBox="0 0 124 124" aria-hidden="true">
        <defs><mask id={maskId}><circle className="gd-donut-draw" cx="62" cy="62" r="47" fill="none" stroke="white" strokeWidth="15" pathLength="100" strokeDasharray="100 0" transform="rotate(-90 62 62)" /></mask></defs>
        <circle cx="62" cy="62" r="47" fill="none" stroke="var(--gd-track)" strokeWidth="14" />
        <g mask={`url(#${maskId})`} transform="rotate(-90 62 62)">
          {mix.map((r, i) => <circle key={partes[i].label} cx="62" cy="62" r="47" pathLength="100" fill="none" strokeWidth="14"
            data-tone={partes[i].tom} className="gd-device-segment" data-muted={ativo !== null && i !== ativo}
            strokeDasharray={`${Math.max(0, r - 0.8)} 100`} strokeDashoffset={-mix.slice(0, i).reduce((s, v) => s + v, 0)} />)}
        </g>
      </svg>
      <div className="gd-device-total">
        <strong>{ativo === null ? <Contador valor={total} /> : fmtNum(partes[ativo].valor)}</strong>
        <span>{ativo === null ? rotuloTotal : partes[ativo].label}</span>
      </div>
    </div>
    <div className="gd-device-list">
      {partes.map((p, i) => <button type="button" key={p.label} aria-pressed={ativo === i} onClick={() => setAtivo(ativo === i ? null : i)}
        style={{ gridTemplateColumns: '118px minmax(0,1fr) 46px' }}>
        <span><i data-tone={p.tom} aria-hidden="true" />{p.label}</span>
        <span className="gd-mix-track" aria-hidden="true"><i className="gd-fill" data-tone={p.tom} style={{ width: `${mix[i]}%` }} /></span>
        <strong>{fmtPct(mix[i])}</strong>
      </button>)}
    </div>
  </div>;
}

/** Barra horizontal simples (ranking). */
export function BarraH({ label, valor, max, tom, texto }: { label: string; valor: number; max: number; tom: Tom; texto?: string }) {
  return <div className="gd-hbar">
    <span title={label}>{label}</span>
    <span className="gd-mix-track" aria-hidden="true"><i className="gd-fill" data-tone={tom} style={{ width: `${max ? valor / max * 100 : 0}%` }} /></span>
    <strong>{texto ?? fmtNum(valor)}</strong>
  </div>;
}

export type ItemMenu<V extends string> = { id: V; label: string; curto: string; grupo?: string; icone: React.ComponentType<{ 'aria-hidden'?: boolean | 'true' }> };

/** Menu flutuante (lateral e inferior) do modelo. */
export function Menu<V extends string>({ itens, ativo, lateral = false, escolher }: { itens: readonly ItemMenu<V>[]; ativo: V; lateral?: boolean; escolher: (v: V) => void }) {
  const nav = useRef<HTMLElement>(null);
  const marca = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const c = nav.current, m = marca.current;
    if (!c || !m) return;
    const ajustar = () => {
      const cur = c.querySelector<HTMLElement>('[aria-current="page"]');
      if (!cur) return;
      m.style.width = `${cur.offsetWidth}px`; m.style.height = `${cur.offsetHeight}px`;
      m.style.transform = `translate(${cur.offsetLeft}px, ${cur.offsetTop}px)`; m.dataset.ready = 'true';
    };
    const ro = new ResizeObserver(ajustar); ro.observe(c); c.querySelectorAll('a').forEach(a => ro.observe(a)); ajustar();
    // na barra de baixo (celular), deixa a tela atual sempre à vista
    const cur = c.querySelector<HTMLElement>('[aria-current="page"]');
    if (!lateral && cur && c.scrollWidth > c.clientWidth) c.scrollTo({ left: cur.offsetLeft - c.clientWidth / 2 + cur.offsetWidth / 2, behavior: 'smooth' });
    return () => ro.disconnect();
  }, [ativo, lateral]);
  const clique = (e: MouseEvent<HTMLAnchorElement>, id: V) => { if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); escolher(id) };
  return <nav ref={nav} className={lateral ? 'gd-dock gd-dock-side' : 'gd-dock gd-dock-bottom'} aria-label={lateral ? 'Atalhos' : 'Telas do relatório'}>
    <span ref={marca} className="gd-dock-indicator" aria-hidden="true" />
    {itens.map(({ id, label, curto, grupo, icone: Icone }, i) => <Fragment key={id}>
    {lateral && grupo && grupo !== itens[i - 1]?.grupo && <span className="gd-dock-group" aria-hidden="true">{grupo}</span>}
    <a href={`#${id}`} aria-label={label} title={label} aria-current={ativo === id ? 'page' : undefined} onClick={e => clique(e, id)}>
      <Icone aria-hidden="true" />
      <span className="gd-dock-text" aria-hidden="true">{label}</span>
      <span className="gd-dock-short" aria-hidden="true">{curto}</span>
      {lateral && <span className="gd-dock-tip" aria-hidden="true">{label}</span>}
    </a></Fragment>)}
  </nav>;
}

export function Janela({ titulo, children, fechar }: { titulo: string; children: ReactNode; fechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { ref.current?.showModal(); ref.current?.querySelector('input')?.focus() }, []);
  return <dialog className="gd-dialog" ref={ref} aria-labelledby={id} onClose={fechar}
    onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
    <section className="gd-dialog-inner">
      <header><h2 id={id}>{titulo}</h2><button type="button" className="gd-icon-button" aria-label="Fechar" onClick={() => ref.current?.close()}><X aria-hidden="true" /></button></header>
      {children}
    </section>
  </dialog>;
}

export function baixarCsv(nome: string, linhas: (string | number)[][]) {
  const csv = '﻿' + linhas.map(l => l.map(c => `"${String(c).replaceAll('"', '""')}"`).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
