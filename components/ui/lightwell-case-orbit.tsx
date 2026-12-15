"use client"

/**
 * LightwellCaseOrbit (21st.dev), adaptado para a Aura:
 * - textos da interface vêm de `labels` (pt/en), sem e-mail nem marca do autor original;
 * - paleta escura em azul-marinho e tipografia herdada do site (no lugar de Impact);
 * - `captureWheel` desligável: na landing a rolagem do mouse segue a página, e o carrossel anda por arrasto, setas e marcadores;
 * - botão de chamada (`ctaHref`) no lugar de "Contact".
 */

import { useEffect, useRef, useState, type CSSProperties, type JSX } from "react"

/* ------------------------------------------------------------------ data */

type Kind = "disc" | "bust" | "waves" | "stripes" | "burst" | "dots" | "skyline" | "pills"

export type OrbitCase = {
  client: string
  head: string
  line: string
  desc: string
  stat1: [string, string]
  stat2: [string, string]
  role: string
  channels: string
  year: string
  frame: string
  from: string
  to: string
  ink: string
  hot: string
  kind: Kind
  side: boolean
  /** Optional photo (URL or data URI). Without one the card draws its own poster art. */
  image?: string
  /** object-position for the photo, e.g. "50% 30%". */
  focus?: string
}

export type OrbitLabels = {
  regiao: string
  marca: string
  marcaSub: string
  indice: string
  cta: string
  ver: string
  dica: string
  caso: string
  papel: string
  canais: string
  fechar: string
  anterior: string
  proximo: string
  irPara: string
  abrir: string
}

const LABELS_EN: OrbitLabels = {
  regiao: "Selected work",
  marca: "Studio",
  marcaSub: "Independent design studio",
  indice: "Index",
  cta: "Contact",
  ver: "View",
  dica: "Drag or use the arrows · click a card to open",
  caso: "Case",
  papel: "Role",
  canais: "Channels",
  fechar: "Close case study",
  anterior: "Previous case",
  proximo: "Next case",
  irPara: "Go to",
  abrir: "open case study",
}

export const LIGHTWELL_CASES: OrbitCase[] = [
  { client: "Client 1", head: "Open late", line: "Project 01 · Open late", desc: "Placeholder case study.", stat1: ["18M", "film views"], stat2: ["2 days", "to sell out"], role: "Launch film, CGI", channels: "Film · Social · Retail", year: "2026", frame: "#e5241d", from: "#ff5a3c", to: "#8f0d0d", ink: "#fff3ea", hot: "#ffd2b8", kind: "disc", side: false },
  { client: "Client 2", head: "Run gold", line: "Project 02 · Run gold", desc: "Placeholder case study.", stat1: ["+41%", "sign-ups"], stat2: ["9", "city chapters"], role: "Identity, campaign", channels: "OOH · Social · Retail", year: "2026", frame: "#f5d90a", from: "#fff2a8", to: "#e08a1e", ink: "#1a1300", hot: "#6b2a00", kind: "stripes", side: true },
  { client: "Client 3", head: "Loud & clear", line: "Project 03 · Loud & clear", desc: "Placeholder case study.", stat1: ["18M", "film views"], stat2: ["2 days", "to sell out"], role: "Launch film, CGI", channels: "Film · Social · Retail", year: "2025", frame: "#6a3df0", from: "#ff9f1c", to: "#e8268f", ink: "#f2ecff", hot: "#1b1055", kind: "bust", side: true },
  { client: "Client 4", head: "Deep end", line: "Project 04 · Deep end", desc: "Placeholder case study.", stat1: ["+33%", "season sales"], stat2: ["12", "public pools"], role: "Campaign, aerial stills", channels: "OOH · Print · Social", year: "2024", frame: "#2f6bff", from: "#3fd6c8", to: "#0a5f78", ink: "#ffffff", hot: "#d9fffb", kind: "waves", side: false },
  { client: "Client 5", head: "Night shift", line: "Project 05 · Night shift", desc: "Placeholder case study.", stat1: ["+27%", "night riders"], stat2: ["40", "stations"], role: "Campaign, wayfinding", channels: "OOH · Social", year: "2025", frame: "#9aa6b8", from: "#1c2535", to: "#3d4e6b", ink: "#eef3ff", hot: "#79e0ff", kind: "dots", side: false },
  { client: "Client 6", head: "Higher", line: "Project 06 · Higher", desc: "Placeholder case study.", stat1: ["6.2M", "plays"], stat2: ["1", "take, no cuts"], role: "Film, direction", channels: "Film · OOH", year: "2024", frame: "#ff7a1a", from: "#ffe3c4", to: "#ff8a3d", ink: "#2a0f00", hot: "#2a0f00", kind: "skyline", side: true },
]

/* ------------------------------------------------------------------ art */

function Art({ c, uid }: { c: OrbitCase; uid: string }) {
  const g = "kc-g" + uid
  const h = c.hot
  let body: JSX.Element
  switch (c.kind) {
    case "disc":
      body = (
        <g>
          <circle cx="58" cy="34" r="25" fill={"url(#" + g + "d)"} />
          {[31, 37, 43].map((r) => <circle key={r} cx="58" cy="34" r={r - 20} fill="none" stroke={h} strokeOpacity={0.35} strokeWidth="0.7" />)}
          <ellipse cx="50" cy="25" rx="7" ry="3.2" fill="#fff" fillOpacity={0.55} transform="rotate(-30 50 25)" />
          <path d="M12 58 Q40 46 70 56 T100 50 L100 66 L12 66Z" fill={h} fillOpacity={0.35} />
        </g>
      )
      break
    case "bust":
      body = (
        <g>
          <circle cx="62" cy="32" r="22" fill={h} fillOpacity={0.22} />
          <path d="M34 66 C34 50 46 46 62 46 C78 46 90 50 90 66Z" fill="#12082e" />
          <ellipse cx="62" cy="30" rx="10.5" ry="12.5" fill="#12082e" />
          <path d="M51 26 C52 18 60 14 68 16 C74 18 74 24 72 28" fill="none" stroke={h} strokeOpacity={0.55} strokeWidth="1.2" />
          <circle cx="53.5" cy="30" r="5.2" fill="none" stroke="#ff7a3c" strokeWidth="1.6" />
        </g>
      )
      break
    case "waves":
      body = (
        <g>
          {[0, 1, 2, 3, 4].map((k) => <path key={k} d={"M0 " + (28 + k * 9) + " Q20 " + (18 + k * 9) + " 40 " + (28 + k * 9) + " T80 " + (28 + k * 9) + " T120 " + (28 + k * 9) + " V70 H0Z"} fill={k % 2 ? "#0b6f8a" : "#46e0d2"} fillOpacity={0.5 + k * 0.1} />)}
          <circle cx="76" cy="20" r="8" fill="#fff" fillOpacity={0.35} />
          <circle cx="76" cy="20" r="3" fill="#fff" fillOpacity={0.8} />
        </g>
      )
      break
    case "stripes":
      body = (
        <g>
          {[0, 1, 2, 3, 4, 5].map((k) => <rect key={k} x={36 + k * 11} y="-10" width="5.5" height="90" fill={k % 2 ? "#ff5a1f" : "#fff6c9"} transform="rotate(24 60 33)" />)}
          <circle cx="68" cy="30" r="11" fill="#1a1300" />
          <path d="M60 40 L68 22 L76 40Z" fill="#fff2a8" />
        </g>
      )
      break
    case "burst": {
      const pts = Array.from({ length: 24 }, (_, k) => {
        const a = (k / 24) * Math.PI * 2
        const r = k % 2 ? 13 : 28
        return (60 + Math.cos(a) * r).toFixed(1) + "," + (34 + Math.sin(a) * r).toFixed(1)
      }).join(" ")
      body = (
        <g>
          <polygon points={pts} fill={h} fillOpacity={0.9} />
          <circle cx="60" cy="34" r="9" fill="#fff" />
        </g>
      )
      break
    }
    case "dots":
      body = (
        <g>
          {Array.from({ length: 45 }, (_, k) => {
            const cx = 12 + (k % 9) * 10.5
            const cy = 10 + Math.floor(k / 9) * 11
            const r = 0.8 + 3.6 * Math.max(0, 1 - Math.hypot(cx - 66, cy - 30) / 38)
            return <circle key={k} cx={cx} cy={cy} r={r} fill={h} fillOpacity={0.9} />
          })}
        </g>
      )
      break
    case "skyline":
      body = (
        <g>
          <circle cx="70" cy="24" r="14" fill="#fff6e8" fillOpacity={0.85} />
          {[[30, 30], [40, 20], [50, 36], [60, 16], [72, 28], [84, 38]].map(([x, t], k) => <rect key={k} x={x} y={t + 8} width="9" height={66 - t - 8} fill="#2a0f00" fillOpacity={0.88 - k * 0.04} />)}
          <path d="M20 14 L26 4 L32 14 Z" fill="#2a0f00" />
        </g>
      )
      break
    default:
      body = (
        <g>
          {[0, 1, 2, 3].map((k) => <rect key={k} x={26 + k * 5} y={8 + k * 14} width={56 - k * 5} height="10" rx="5" fill={k % 2 ? "#04210f" : "#fff"} fillOpacity={k % 2 ? 0.85 : 0.9} />)}
        </g>
      )
  }
  return (
    <svg viewBox="0 0 100 66" preserveAspectRatio="xMidYMid slice" className="kc-svg" aria-hidden="true">
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c.from} /><stop offset="1" stopColor={c.to} /></linearGradient>
        <radialGradient id={g + "d"} cx="0.38" cy="0.32" r="0.8"><stop offset="0" stopColor={c.ink} /><stop offset="0.5" stopColor={c.from} /><stop offset="1" stopColor={c.to} /></radialGradient>
      </defs>
      <rect width="100" height="66" fill={"url(#" + g + ")"} />
      {body}
    </svg>
  )
}

/** "18M", "+33%", "2 days", "#1": counts the number up from zero each time `run` turns on. */
function CountUp({ value, run }: { value: string; run: boolean }) {
  const m = /^([^\d]*)(\d+(?:\.\d+)?)(.*)$/.exec(value)
  const [t, setT] = useState(1)
  useEffect(() => {
    if (!m || !run) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setT(1); return }
    let raf = 0
    const start = performance.now() + 220
    setT(0)
    const tick = (now: number) => {
      const k = clamp((now - start) / 1000, 0, 1)
      setT(1 - Math.pow(1 - k, 3))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, run])
  if (!m) return <>{value}</>
  const n = parseFloat(m[2])
  const dec = (m[2].split(".")[1] || "").length
  const shownN = (n * t).toFixed(dec)
  return (
    <span className="kc-num">
      <span aria-hidden="true">{m[1] + shownN + m[3]}</span>
      <span className="kc-sr">{value}</span>
    </span>
  )
}

/* ------------------------------------------------------------------ css */

const DISPLAY = "font-family:inherit;font-weight:700;letter-spacing:-.025em"

const CSS =
  ".kc-root{position:relative;width:100%;overflow:hidden;isolation:isolate;font-family:inherit;background:var(--kc-bg);color:var(--kc-fg);transition:background-color .7s ease,color .7s ease;outline:none;user-select:none;-webkit-user-select:none;touch-action:pan-y;--kc-gut:clamp(16px,3.2vw,48px)}" +
  ".kc-dark{--kc-bg:#06142e;--kc-fg:#fbf6ec;--kc-dim:rgba(219,234,254,.62);--kc-pill:rgba(245,207,134,.12);--kc-pillb:rgba(245,207,134,.22);--kc-btn:#fbf6ec;--kc-btnfg:#0f3a2e;--kc-ray:rgba(244,207,126,.55);--kc-glow:rgba(186,230,253,.95)}" +
  ".kc-light{--kc-bg:#eaf2ff;--kc-fg:#081633;--kc-dim:rgba(18,38,32,.6);--kc-pill:rgba(255,255,255,.75);--kc-pillb:rgba(159,20,40,.14);--kc-btn:#9f1428;--kc-btnfg:#ffffff;--kc-ray:rgba(255,255,255,.95);--kc-glow:rgba(255,255,255,1)}" +
  ".kc-root:focus-visible{box-shadow:inset 0 0 0 2px #e3a93f}" +
  ".kc-stage{position:absolute;inset:0;perspective:1400px;z-index:1}" +
  ".kc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
  ".kc-num{font-variant-numeric:tabular-nums}" +
  ".kc-light-wrap{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;z-index:2;will-change:opacity}" +
  ".kc-bloom{position:absolute;width:var(--kc-lw);height:var(--kc-lw);left:calc(var(--kc-lw)/-2);top:calc(var(--kc-lw)/-2);border-radius:50%;background:radial-gradient(closest-side,var(--kc-glow) 0,rgba(244,207,126,.42) 5%,rgba(28,122,86,.16) 18%,rgba(192,31,53,.05) 45%,rgba(255,255,255,0) 100%)}" +
  ".kc-rays{position:absolute;width:var(--kc-lw);height:var(--kc-lw);left:calc(var(--kc-lw)/-2);top:calc(var(--kc-lw)/-2);border-radius:50%;background:repeating-conic-gradient(from 0deg,var(--kc-ray) 0deg,rgba(255,255,255,0) 1.6deg,rgba(255,255,255,0) 15deg,var(--kc-ray) 15deg);-webkit-mask-image:radial-gradient(closest-side,#000 0,rgba(0,0,0,.4) 18%,transparent 62%);mask-image:radial-gradient(closest-side,#000 0,rgba(0,0,0,.4) 18%,transparent 62%);opacity:.3}" +
  ".kc-rays2{transform:rotate(7deg) scale(.72);opacity:.2;background:repeating-conic-gradient(from 0deg,var(--kc-ray) 0deg,rgba(255,255,255,0) 1.4deg,rgba(255,255,255,0) 23deg,var(--kc-ray) 23deg)}" +
  ".kc-core{position:absolute;width:calc(var(--kc-lw)*.03);height:calc(var(--kc-lw)*.03);left:calc(var(--kc-lw)*-.015);top:calc(var(--kc-lw)*-.015);border-radius:50%;background:#fff;box-shadow:0 0 calc(var(--kc-lw)*.02) calc(var(--kc-lw)*.012) rgba(240,249,255,.95),0 0 calc(var(--kc-lw)*.09) calc(var(--kc-lw)*.03) rgba(244,207,126,.4)}" +
  ".kc-card{position:absolute;left:50%;top:50%;width:var(--kc-cw);height:var(--kc-ch);margin:calc(var(--kc-ch)/-2) 0 0 calc(var(--kc-cw)/-2);font-size:calc(var(--kc-cw)/20);transform-origin:50% 50%;transform-style:preserve-3d;visibility:hidden}" +
  ".kc-slice{position:absolute;top:0;height:100%;overflow:hidden;opacity:var(--kc-o,0);backface-visibility:hidden;-webkit-backface-visibility:hidden}" +
  ".kc-face{position:absolute;top:0;height:100%;width:var(--kc-cw);border-radius:.75em;overflow:hidden;box-shadow:inset 0 0 0 .08em rgba(255,255,255,.2)}" +
  ".kc-veil{position:absolute;inset:0;background:var(--kc-bg);opacity:var(--kc-v,0);pointer-events:none;transition:background-color .7s ease}" +
  ".kc-shade{position:absolute;left:8%;right:8%;top:14%;bottom:-6%;border-radius:2em;background:rgba(4,18,14,.6);filter:blur(1.6em);opacity:0;pointer-events:none}" +
  ".kc-light .kc-shade{background:rgba(120,30,36,.28)}" +
  ".kc-hit{position:absolute;inset:0;border:0;padding:0;margin:0;background:transparent;cursor:pointer;border-radius:.75em;color:inherit;font:inherit;text-align:left;transform:translateZ(2px)}" +
  ".kc-hit:focus-visible{outline:.25em solid #f4cf7e;outline-offset:.2em}" +
  ".kc-light .kc-hit:focus-visible{outline-color:#9f1428}" +
  ".kc-art{position:absolute;overflow:hidden;border-radius:.42em;pointer-events:none;background:rgba(0,0,0,.2)}" +
  ".kc-svg,.kc-img{position:absolute;inset:0;width:100%;height:100%;max-width:none;display:block}.kc-img{object-fit:cover}" +
  ".kc-head{position:absolute;pointer-events:none;" + DISPLAY + ";line-height:.92}" +
  ".kc-head-side{left:2.4%;top:6%;bottom:5.5%;width:23%;writing-mode:vertical-rl;transform:rotate(180deg);font-size:1.9em;line-height:.9;display:flex;align-items:center;justify-content:flex-start;text-transform:uppercase;overflow:hidden}" +
  ".kc-head-over{left:4%;top:3.4%;height:15%;max-width:64%;font-size:1.6em;line-height:1;display:flex;align-items:center;white-space:nowrap}" +
  ".kc-badge{position:absolute;right:5.5%;top:8%;color:#fff;display:flex;align-items:center;gap:.35em;font-size:.62em;font-weight:800;letter-spacing:-.01em;pointer-events:none;white-space:nowrap;text-shadow:0 .05em .4em rgba(0,0,0,.45)}" +
  ".kc-band .kc-badge{top:6.2%;right:4.6%;color:inherit;text-shadow:none}" +
  ".kc-badge i{width:.72em;height:.72em;border-radius:50%;border:.2em solid currentColor;display:block;box-sizing:border-box}" +
  ".kc-sheen{position:absolute;inset:0;pointer-events:none;border-radius:inherit;background:linear-gradient(100deg,rgba(0,0,0,.22) 0,rgba(255,255,255,.0) 18%,rgba(255,255,255,.16) 46%,rgba(255,255,255,0) 62%,rgba(0,0,0,.18) 100%);mix-blend-mode:soft-light}" +
  ".kc-chip{position:absolute;left:0;top:0;display:flex;align-items:center;gap:.5em;padding:.45em .9em .45em .7em;border-radius:99em;background:#fff;color:#0f3a2e;font-size:.95em;font-weight:700;pointer-events:none;opacity:0;transform:translate(-50%,-160%);transition:opacity .18s ease;box-shadow:0 .4em 1.2em rgba(0,0,0,.3);white-space:nowrap}" +
  ".kc-chip i{width:.7em;height:.7em;border-radius:50%;display:block}" +
  ".kc-chip b{font-weight:500;opacity:.5}" +
  ".kc-hit:hover .kc-chip{opacity:1}" +
  ".kc-open-on .kc-hit:hover .kc-chip{opacity:0}" +
  ".kc-top{position:absolute;left:var(--kc-gut);right:var(--kc-gut);top:calc(var(--kc-s)*22px);height:calc(var(--kc-s)*44px);display:flex;align-items:flex-start;justify-content:space-between;z-index:30;pointer-events:none}" +
  ".kc-brand{display:flex;flex-direction:column;gap:calc(var(--kc-s)*3px);pointer-events:auto;color:inherit}" +
  ".kc-brand b{" + DISPLAY + ";font-size:calc(var(--kc-s)*22px);line-height:1}" +
  ".kc-brand span{font-size:calc(var(--kc-s)*11px);color:var(--kc-dim);line-height:1.2}" +
  ".kc-nav{display:flex;gap:calc(var(--kc-s)*8px);align-items:center;transition:opacity .45s ease,transform .45s ease;pointer-events:auto}" +
  ".kc-open-on .kc-nav{opacity:0;transform:translateY(-8px);pointer-events:none}" +
  ".kc-pill{height:calc(var(--kc-s)*34px);min-height:32px;padding:0 calc(var(--kc-s)*14px);border-radius:99em;border:0;background:var(--kc-pill);color:inherit;font:inherit;font-size:calc(var(--kc-s)*12.5px);font-weight:700;display:inline-flex;align-items:center;gap:.35em;white-space:nowrap;flex-shrink:0;cursor:pointer;text-decoration:none;box-shadow:inset 0 0 0 1px var(--kc-pillb);transition:background-color .3s ease,transform .3s ease}" +
  ".kc-pill:hover{transform:translateY(-1px)}" +
  ".kc-pill sup{font-size:.62em;opacity:.6;margin-top:-.5em}" +
  ".kc-round{width:calc(var(--kc-s)*34px);min-width:32px;padding:0;justify-content:center}" +
  ".kc-round svg{width:calc(var(--kc-s)*15px);height:calc(var(--kc-s)*15px);min-width:14px;min-height:14px;display:block}" +
  ".kc-close{position:absolute;right:var(--kc-gut);top:calc(var(--kc-s)*22px);z-index:40;opacity:0;pointer-events:none;transform:scale(.8);transition:opacity .4s ease .1s,transform .4s ease .1s}" +
  ".kc-open-on .kc-close{opacity:1;pointer-events:auto;transform:none}" +
  ".kc-foot{position:absolute;left:var(--kc-gut);right:var(--kc-gut);bottom:calc(var(--kc-s)*30px);z-index:20;display:flex;align-items:flex-end;justify-content:space-between;gap:16px;pointer-events:none;transition:opacity .5s ease .15s,filter .5s ease .15s}" +
  ".kc-open-on .kc-foot{opacity:0;filter:blur(8px);transition:opacity .22s ease,filter .22s ease}" +
  ".kc-meta{display:flex;flex-direction:column;gap:calc(var(--kc-s)*6px);transition:opacity .2s ease,filter .2s ease,transform .2s ease}" +
  ".kc-meta.kc-swap{opacity:0;filter:blur(10px);transform:translateY(8px);transition-duration:.18s}" +
  ".kc-meta.kc-in{transition:opacity .45s ease,filter .45s ease,transform .45s cubic-bezier(.2,.8,.2,1)}" +
  ".kc-count{font-size:calc(var(--kc-s)*11px);font-weight:700;letter-spacing:.04em;font-variant-numeric:tabular-nums}" +
  ".kc-count span{color:var(--kc-dim);font-weight:500}" +
  ".kc-title{display:flex;align-items:center;gap:calc(var(--kc-s)*12px);" + DISPLAY + ";font-size:calc(var(--kc-s)*76px);line-height:.98;margin:0}" +
  ".kc-title i{width:calc(var(--kc-s)*14px);height:calc(var(--kc-s)*14px);border-radius:50%;display:block;flex:none;align-self:center;margin-top:calc(var(--kc-s)*8px)}" +
  ".kc-sub{font-size:calc(var(--kc-s)*12px);font-weight:700}" +
  ".kc-sub span{color:var(--kc-dim);font-weight:500}" +
  ".kc-hint{display:flex;align-items:center;gap:calc(var(--kc-s)*10px);font-size:calc(var(--kc-s)*11px);color:var(--kc-dim);margin-top:calc(var(--kc-s)*8px)}" +
  ".kc-hint:before{content:'';width:calc(var(--kc-s)*18px);height:1px;background:currentColor;display:block}" +
  ".kc-ticks{display:flex;align-items:flex-end;gap:calc(var(--kc-s)*9px);height:calc(var(--kc-s)*24px);pointer-events:auto}" +
  ".kc-tick{width:3px;height:calc(var(--kc-s)*10px);background:var(--kc-dim);opacity:.55;border-radius:2px;padding:0;border:0;position:relative;cursor:pointer;transform-origin:50% 100%}" +
  ".kc-tick:before{content:'';position:absolute;left:-7px;right:-7px;top:-12px;bottom:-6px}" +
  ".kc-detail{position:absolute;z-index:25;display:flex;flex-direction:column;justify-content:center;pointer-events:none}" +
  ".kc-detail>*{opacity:0;transform:translateY(14px);filter:blur(6px);transition:opacity .18s ease,transform .18s ease,filter .18s ease}" +
  ".kc-d-on{pointer-events:auto}" +
  ".kc-d-on>*{opacity:1;transform:none;filter:blur(0);transition:opacity .55s ease,transform .6s cubic-bezier(.2,.8,.2,1),filter .55s ease}" +
  ".kc-d-on>*:nth-child(1){transition-delay:.3s}.kc-d-on>*:nth-child(2){transition-delay:.36s}.kc-d-on>*:nth-child(3){transition-delay:.42s}.kc-d-on>*:nth-child(4){transition-delay:.48s}.kc-d-on>*:nth-child(5){transition-delay:.54s}.kc-d-on>*:nth-child(6){transition-delay:.6s}.kc-d-on>*:nth-child(7){transition-delay:.66s}" +
  ".kc-eyebrow{display:flex;align-items:center;gap:calc(var(--kc-s)*8px);font-size:calc(var(--kc-s)*12px);font-weight:700;color:var(--kc-dim)}" +
  ".kc-eyebrow i{width:calc(var(--kc-s)*7px);height:calc(var(--kc-s)*7px);border-radius:50%;display:block}" +
  ".kc-h2{" + DISPLAY + ";font-size:calc(var(--kc-s)*50px);line-height:1.02;margin:calc(var(--kc-s)*8px) 0 0}" +
  ".kc-tag{font-size:calc(var(--kc-s)*16px);font-weight:700;margin:calc(var(--kc-s)*6px) 0 0}" +
  ".kc-desc{font-size:max(13px,calc(var(--kc-s)*14px));line-height:1.55;color:var(--kc-dim);margin:calc(var(--kc-s)*14px) 0 0;max-width:34em}" +
  ".kc-stats{display:grid;grid-template-columns:1fr 1fr;gap:calc(var(--kc-s)*12px);margin:calc(var(--kc-s)*22px) 0 0;padding-bottom:calc(var(--kc-s)*14px);border-bottom:1px solid var(--kc-pillb)}" +
  ".kc-stats b{display:block;" + DISPLAY + ";font-size:calc(var(--kc-s)*30px);line-height:1.05;color:#f4cf7e}" +
  ".kc-light .kc-stats b{color:#9f1428}" +
  ".kc-stats>div>span{display:block;font-size:calc(var(--kc-s)*12px);color:var(--kc-dim);margin-top:calc(var(--kc-s)*2px)}" +
  ".kc-rows{margin:0;padding:0;list-style:none}" +
  ".kc-rows li{display:flex;justify-content:space-between;gap:12px;padding:calc(var(--kc-s)*9px) 0;border-bottom:1px solid var(--kc-pillb);font-size:calc(var(--kc-s)*12.5px);font-weight:700;text-align:right}" +
  ".kc-rows li span{color:var(--kc-dim);font-weight:500;text-align:left}" +
  ".kc-actions{display:flex;align-items:center;justify-content:space-between;margin-top:calc(var(--kc-s)*18px)}" +
  ".kc-cta{background:var(--kc-btn);color:var(--kc-btnfg);box-shadow:none;height:calc(var(--kc-s)*38px);padding:0 calc(var(--kc-s)*18px)}" +
  ".kc-arrows{display:flex;gap:calc(var(--kc-s)*8px)}" +
  "@media (prefers-reduced-motion:reduce){.kc-root,.kc-detail>*,.kc-meta,.kc-nav,.kc-close,.kc-foot,.kc-chip{transition:none!important}}"

/* ------------------------------------------------------------------ component */

export type LightwellCaseOrbitProps = {
  /** Stage height. Give it a definite length: it never reads a parent's height. */
  height?: number | string
  theme?: "dark" | "light"
  /** Interface texts. Defaults to English. */
  labels?: Partial<OrbitLabels>
  /** Link behind the header and detail call-to-action buttons. */
  ctaHref?: string
  /** Project cards. */
  cases?: OrbitCase[]
  /** When false (default), the mouse wheel scrolls the page; the ring moves by drag, arrows and ticks. */
  captureWheel?: boolean
  className?: string
  style?: CSSProperties
}

// #region maths
const wrap = (d: number, n: number) => ((((d + n / 2) % n) + n) % n) - n / 2
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
/** Place on the spiral: 0 = the active card, 1..N-1 = upcoming (winding into the light),
 *  -1..0 = the card that just left (flying out past the viewer). */
const spiralD = (i: number, pos: number, n: number) => {
  const d = (((i - pos) % n) + n) % n
  return d > n - 1 ? d - n : d
}
const snapTo = (t: number, dir: number) => {
  const f = t - Math.floor(t)
  if (dir > 0) return f > 0.12 ? Math.ceil(t) : Math.floor(t)
  return f < 0.88 ? Math.floor(t) : Math.ceil(t)
}
const A0 = (222 * Math.PI) / 180
const A_NEAR = (140 * Math.PI) / 180
const TILT = 0.31
const span = (n: number) => Math.min(8.4, n - 0.6)
const ringAt = (d: number, n: number) => {
  const T = span(n)
  const a = A0 - (d * Math.PI * 2) / T
  const f = 1 / (1 - TILT * Math.cos(a - A_NEAR))
  const l = clamp(1 - d, 0, 1)
  const L = l * l * (3 - 2 * l)
  const inward = clamp((d - (T - 2.6)) / 2.6, 0, 1)
  const r = f * (1 - 0.6 * inward) * (1 + 0.55 * L)
  const s = f * (1 - 0.55 * inward) * (1 + 1.25 * L)
  const tail = clamp((T + 0.4 - d) / 1.6, 0, 1)
  const depth = 0.8 + 0.2 * clamp((f - 0.76) / 0.69, 0, 1)
  const o = (L + (1 - L) * 0.88 * depth) * tail * tail * (3 - 2 * tail)
  return { a, r, s, o, z: Math.round(40 + f * 8 + L * 20 - inward * 10) }
}
const S0 = ringAt(0, 14).s
const spiral = (d: number, n: number) => {
  if (d < 0) {
    const k = -d
    const p = ringAt(0, n)
    const a = p.a + k * 0.32
    const r = p.r * (1 + 0.55 * k)
    const fade = 1 - k / 0.85
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, s: (p.s / S0) * (1 + 0.7 * k), o: fade <= 0 ? 0 : fade * fade * (3 - 2 * fade), z: 70 }
  }
  const p = ringAt(d, n)
  return { x: Math.cos(p.a) * p.r, y: Math.sin(p.a) * p.r, s: p.s / S0, o: p.o, z: p.z }
}
// #endregion

const SIDE = 1.08
const NS = 6
const BEND_RING = 0.7
const BEND_OPEN = 0.1

const pad = (n: number) => (n < 10 ? "0" + n : "" + n)

export default function LightwellCaseOrbit({
  height = "100svh",
  theme = "dark",
  labels,
  ctaHref,
  cases = LIGHTWELL_CASES,
  captureWheel = false,
  className = "",
  style,
}: LightwellCaseOrbitProps) {
  const L = { ...LABELS_EN, ...labels }
  const N = cases.length
  const rootRef = useRef(null as HTMLDivElement | null)
  const cardRefs = useRef([] as (HTMLDivElement | null)[])
  const lightRef = useRef(null as HTMLDivElement | null)
  const tickRefs = useRef([] as (HTMLButtonElement | null)[])
  const raysRef = useRef(null as HTMLDivElement | null)
  const st = useRef({
    pos: 0, target: 0, open: -1, openAmt: [] as number[], w: 1200, h: 700, snap: 0, drag: 0,
    reduced: false, visible: true, active: 0, dim: 0, lastOp: [] as string[], lastOv: [] as number[], lastBend: [] as string[],
  })
  const detailRef = useRef(null as HTMLDivElement | null)
  const sliceRefs = useRef([] as (HTMLDivElement | null)[][])
  const shadeRefs = useRef([] as (HTMLDivElement | null)[])
  const hitRefs = useRef([] as (HTMLButtonElement | null)[])
  const [active, setActive] = useState(0)
  const [shown, setShown] = useState(0)
  const [metaPhase, setMetaPhase] = useState("")
  const [open, setOpen] = useState(-1)
  const [dIdx, setDIdx] = useState(0)
  const [dOn, setDOn] = useState(false)

  const goTo = (i: number) => {
    const s = st.current
    const base = Math.round(s.pos)
    s.target = base + wrap(i - base, N)
  }
  const openCase = (i: number) => {
    const s = st.current
    s.open = i
    goTo(i)
    setOpen(i)
  }
  const closeCase = () => {
    st.current.open = -1
    setOpen(-1)
  }
  const step = (dir: number) => {
    const s = st.current
    if (s.open >= 0) openCase((s.open + dir + N) % N)
    else s.target = Math.round(s.target) + dir
  }

  useEffect(() => {
    if (active === shown) return
    setMetaPhase("kc-swap")
    const a = setTimeout(() => {
      setShown(active)
      setMetaPhase("kc-in kc-swap")
      requestAnimationFrame(() => requestAnimationFrame(() => setMetaPhase("kc-in")))
    }, st.current.reduced ? 0 : 190)
    return () => clearTimeout(a)
  }, [active, shown])

  useEffect(() => {
    if (open < 0) { setDOn(false); return }
    if (open === dIdx) { setDOn(true); return }
    setDOn(false)
    const a = setTimeout(() => { setDIdx(open); setDOn(true) }, st.current.reduced ? 0 : 220)
    return () => clearTimeout(a)
  }, [open, dIdx])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const s = st.current
    s.openAmt = cases.map(() => 0)
    s.lastOp = cases.map(() => "")
    s.lastOv = cases.map(() => 0)
    s.lastBend = cases.map(() => "")
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    s.reduced = mq.matches
    const onMq = () => { s.reduced = mq.matches }
    mq.addEventListener("change", onMq)

    const lay = { cw: 600, ch: 380, gut: 40, narrow: false, sc: 0.5, reach: 300, cx: 0, cy: 0, top: 80 }
    const measure = (w: number, h: number) => {
      s.w = w; s.h = h
      const narrow = w < 560 || (w < 720 && h > w)
      const gut = clamp(w * 0.032, 16, 48)
      const sv = clamp(Math.min(w / 1440, h / 820), narrow ? 0.62 : 0.55, 1.5)
      const top = Math.round((22 + 44) * sv + (narrow ? 10 : 12))
      const room = h - top - 34
      let cw = narrow ? w - gut * 2 : Math.min(w * 0.56, room * 1.5)
      let ch = cw * 0.64
      if (!narrow && ch > room) { ch = room; cw = ch / 0.64 }
      Object.assign(lay, { cw, ch, gut, narrow, top })
      const ex = narrow ? 0 : Math.max(0, sv / Math.min(w / 1440, h / 820) - 1)
      const activeW = narrow ? w * 0.5 : Math.min(w * 0.29, h * 0.52) / (1 + ex)
      lay.sc = activeW / cw
      const d0 = narrow ? Math.min(w * 0.25, h * 0.2) : Math.min(w * 0.155, h * 0.27) / (1 + ex * 0.6)
      lay.reach = d0
      lay.cx = w * (narrow ? 0.58 : 0.555 + 0.25 * ex)
      lay.cy = h * (narrow ? 0.47 : 0.54)
      root.style.setProperty("--kc-cw", cw.toFixed(1) + "px")
      root.style.setProperty("--kc-ch", ch.toFixed(1) + "px")
      root.style.setProperty("--kc-s", sv.toFixed(3))
      root.style.setProperty("--kc-gut", gut.toFixed(1) + "px")
      root.style.setProperty("--kc-lw", (Math.min(w, h * 1.5) * (narrow ? 0.9 : 0.62)).toFixed(0) + "px")
      const det = detailRef.current
      if (det) {
        if (narrow) {
          det.style.left = gut + "px"; det.style.right = gut + "px"; det.style.top = top + ch + 18 + "px"; det.style.bottom = "14px"
          det.style.justifyContent = "flex-start"
        } else {
          det.style.left = gut + cw + Math.max(32, gut * 1.4) + "px"; det.style.right = gut + "px"; det.style.top = top + "px"; det.style.bottom = "34px"
          det.style.justifyContent = "center"
        }
      }
    }
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect
      if (r.width > 0 && r.height > 0) measure(r.width, r.height)
    })
    ro.observe(root)

    const onScroll = () => { if (root.scrollTop || root.scrollLeft) { root.scrollTop = 0; root.scrollLeft = 0 } }
    root.addEventListener("scroll", onScroll)


    let raf = 0
    let last = performance.now()
    const t0 = last

    const frame = (now: number) => {
      if (!s.visible) { raf = 0; return }
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const intro = s.reduced ? 1 : clamp((now - t0) / 1000 / (1.6 + N * 0.07), 0, 1)
      s.pos += (s.target - s.pos) * (s.reduced ? 1 : 1 - Math.exp(-dt * 5.5))
      if (Math.abs(s.target - s.pos) < 0.0005) s.pos = s.target
      const act = ((Math.round(s.pos) % N) + N) % N
      if (act !== s.active) { s.active = act; setActive(act) }
      const dimGoal = s.open >= 0 ? 1 : 0
      s.dim = dimGoal > s.dim ? Math.min(1, s.dim + (s.reduced ? 1 : dt / 0.25)) : Math.max(0, s.dim - (s.reduced ? 1 : dt / 0.6))
      const dimG = s.dim * s.dim * (3 - 2 * s.dim)
      const openG = dimG
      const { cw, ch, w, h } = { cw: lay.cw, ch: lay.ch, w: s.w, h: s.h }
      let busy = false
      for (let i = 0; i < N; i++) if (i !== s.open && s.openAmt[i] > 0.3) busy = true
      for (let i = 0; i < N; i++) {
        const el = cardRefs.current[i]
        if (!el) continue
        const goal = s.open === i ? 1 : 0
        const stepO = s.reduced ? 1 : dt / 0.75
        const switching = s.open >= 0 && s.open !== i
        if (goal > s.openAmt[i]) { if (!busy || s.openAmt[i] > 0) s.openAmt[i] = Math.min(goal, s.openAmt[i] + stepO) }
        else s.openAmt[i] = Math.max(goal, s.openAmt[i] - stepO * (switching ? 2.6 : 1.15))
        const o = ease(clamp((s.openAmt[i] - (goal ? 0.18 : 0)) / (goal ? 0.82 : 0.9), 0, 1))

        const local = s.reduced ? 1 : easeOut(clamp(((now - t0) / 1000 - i * 0.07) / 1.1, 0, 1))
        const p = spiral(spiralD(i, s.pos, N), N)
        const sx = p.x * lay.reach * (lay.narrow ? 0.92 : SIDE)
        const sy = p.y * lay.reach
        let x = lay.cx - w / 2 + sx * local
        let y = lay.cy - h / 2 + sy * local
        const len = Math.hypot(sx, sy) || 1
        const nx = sx / len
        const ny = sy / len
        let rY = -nx * 34
        let rX = ny * 22
        let rZ = -nx * ny * 18 - 5
        let scale = lay.sc * p.s * (0.2 + 0.8 * local)
        let opacity = p.o * local
        let z = p.z

        const ox = lay.narrow ? 0 : -w / 2 + lay.gut + cw / 2
        const oy = lay.narrow ? -h / 2 + lay.top + ch / 2 : (lay.top - 34) / 2
        x += (ox - x) * o; y += (oy - y) * o
        rY *= 1 - o; rX *= 1 - o; rZ *= 1 - o
        scale += (1 - scale) * o
        if (s.open !== i || s.openAmt[i] === 0) opacity *= 1 - (lay.narrow ? 0.97 : 0.88) * dimG
        if (o > 0.001 || (s.open === i && s.openAmt[i] > 0)) {
          const solid = s.open >= 0 && s.open !== i ? s.openAmt[i] * s.openAmt[i] : Math.min(1, s.openAmt[i] * 2.2)
          opacity = opacity + (1 - opacity) * solid
          z = 70
        }
        el.style.transform = "translate3d(" + x.toFixed(2) + "px," + y.toFixed(2) + "px,0) rotateY(" + rY.toFixed(2) + "deg) rotateX(" + rX.toFixed(2) + "deg) rotateZ(" + rZ.toFixed(2) + "deg) scale(" + scale.toFixed(4) + ")"
        el.style.zIndex = "" + z
        el.style.visibility = opacity < 0.005 ? "hidden" : "visible"
        const ov = Math.min(12, Math.ceil(1.5 / Math.max(0.05, scale)))
        if (ov !== s.lastOv[i]) { s.lastOv[i] = ov; el.style.setProperty("--kc-ov", ov + "px") }
        const op = opacity.toFixed(3)
        if (op !== s.lastOp[i]) {
          s.lastOp[i] = op
          const a = Math.min(1, opacity * 10)
          el.style.setProperty("--kc-o", a.toFixed(3))
          el.style.setProperty("--kc-v", (a > 0 ? 1 - opacity / a : 0).toFixed(3))
          const sh = shadeRefs.current[i]
          if (sh) sh.style.opacity = (opacity * opacity * 0.9).toFixed(3)
        }
        const hit = hitRefs.current[i]
        if (hit) hit.style.pointerEvents = opacity < 0.25 || (s.open >= 0 && s.open !== i) ? "none" : "auto"
        const bend = BEND_RING + (BEND_OPEN - BEND_RING) * o
        const key = bend.toFixed(3) + "|" + cw.toFixed(1)
        if (key !== s.lastBend[i]) {
          s.lastBend[i] = key
          const R = cw / bend
          const sl = sliceRefs.current[i] || []
          for (let k = 0; k < NS; k++) {
            const e = sl[k]
            if (!e) continue
            const f = (k + 0.5) / NS - 0.5
            const phi = f * bend
            const dx = R * Math.sin(phi) - f * cw
            const dz = R * Math.cos(phi) - R
            e.style.transform = "translate3d(" + dx.toFixed(2) + "px,0," + dz.toFixed(2) + "px) rotateY(" + ((phi * 180) / Math.PI).toFixed(3) + "deg)"
          }
        }
      }
      const lt = lightRef.current
      if (lt) {
        lt.style.transform = "translate(" + lay.cx.toFixed(1) + "px," + lay.cy.toFixed(1) + "px)"
        lt.style.opacity = ((1 - openG * 0.92) * clamp(intro * 3, 0, 1)).toFixed(3)
      }
      if (raysRef.current) raysRef.current.style.transform = "rotate(" + (s.pos * 11 + (now - t0) * 0.002).toFixed(2) + "deg)"
      for (let i = 0; i < N; i++) {
        const t = tickRefs.current[i]
        if (!t) continue
        const d = Math.abs(wrap(i - s.pos, N))
        const k = Math.max(0, 1 - d)
        t.style.transform = "scaleY(" + (1 + 1.4 * k).toFixed(3) + ")"
        t.style.opacity = (0.45 + 0.55 * k).toFixed(3)
      }
    }
    raf = requestAnimationFrame(frame)
    // Fora da tela o laço para de vez e volta quando a peça reaparece.
    const io = new IntersectionObserver((e) => {
      s.visible = e[0].isIntersecting
      if (s.visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) }
    })
    io.observe(root)

    const scheduleSnap = (dir: number) => {
      window.clearTimeout(s.snap)
      s.snap = window.setTimeout(() => { s.target = snapTo(s.target, dir) }, 120)
    }
    const onWheel = (e: WheelEvent) => {
      if (s.open >= 0) return
      e.preventDefault()
      const k = e.deltaMode === 1 ? 16 : 1
      const dy = clamp((Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * k, -140, 140)
      if (dy === 0) return
      s.target += dy * 0.0032
      scheduleSnap(dy > 0 ? 1 : -1)
    }
    if (captureWheel) root.addEventListener("wheel", onWheel, { passive: false })

    let dragX = 0
    let dragging = false
    let moved = 0
    const onDown = (e: PointerEvent) => {
      if (s.open >= 0) return
      if ((e.target as HTMLElement).closest(".kc-top,.kc-ticks")) return
      dragging = true; dragX = e.clientX; moved = 0
    }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return
      const dx = e.clientX - dragX
      dragX = e.clientX
      moved += Math.abs(dx)
      if (moved > 6 && dx !== 0) { s.target -= dx * 0.006; scheduleSnap(dx < 0 ? 1 : -1) }
      s.drag = moved
    }
    const onUp = () => { dragging = false; window.setTimeout(() => { s.drag = 0 }, 0) }
    root.addEventListener("pointerdown", onDown)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && s.open >= 0) { s.open = -1; setOpen(-1) }
      else if (e.key === "ArrowRight") { e.preventDefault(); step(1) }
      else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1) }
    }
    root.addEventListener("keydown", onKey)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      mq.removeEventListener("change", onMq)
      window.clearTimeout(s.snap)
      root.removeEventListener("wheel", onWheel)
      root.removeEventListener("pointerdown", onDown)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      root.removeEventListener("keydown", onKey)
      root.removeEventListener("scroll", onScroll)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [N, captureWheel])

  const cur = cases[shown] || cases[0]
  const det = cases[dIdx] || cases[0]
  const chipMove = (e: { nativeEvent: PointerEvent; currentTarget: HTMLElement }) => {
    const chip = e.currentTarget.querySelector(".kc-chip") as HTMLElement | null
    if (chip) { chip.style.left = e.nativeEvent.offsetX + "px"; chip.style.top = e.nativeEvent.offsetY + "px" }
  }
  const arrow = (d: string) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
  )

  return (
    <div
      ref={rootRef}
      className={"kc-root " + (theme === "dark" ? "kc-dark" : "kc-light") + (open >= 0 ? " kc-open-on" : "") + (className ? " " + className : "")}
      style={{ height, ...style }}
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label={L.regiao}
    >
      <style>{CSS}</style>

      <div className="kc-stage">
        <div className="kc-light-wrap" ref={lightRef} aria-hidden="true">
          <div className="kc-bloom" />
          <div ref={raysRef} style={{ position: "absolute", left: 0, top: 0 }}>
            <div className="kc-rays" />
            <div className="kc-rays kc-rays2" />
          </div>
          <div className="kc-core" />
        </div>

        {cases.map((c, i) => (
          <div key={i} className="kc-card" ref={(el) => { cardRefs.current[i] = el }}>
            <div className="kc-shade" ref={(el) => { shadeRefs.current[i] = el }} style={{ transform: "translateZ(-60px)" }} />
            {Array.from({ length: NS }, (_, k) => (
              <div
                key={k}
                className="kc-slice"
                aria-hidden="true"
                ref={(el) => { (sliceRefs.current[i] = sliceRefs.current[i] || [])[k] = el }}
                style={{ left: "calc(var(--kc-cw) * " + k + " / " + NS + " - var(--kc-ov, 1px))", width: "calc(var(--kc-cw) / " + NS + " + var(--kc-ov, 1px) * 2)" }}
              >
                <div className={"kc-face" + (c.side ? "" : " kc-band")} style={{ left: "calc(var(--kc-cw) * -" + k + " / " + NS + " + var(--kc-ov, 1px))", background: c.frame, color: c.ink }}>
                  <div className="kc-art" style={c.side ? { left: "27%", right: "3.2%", top: "4.8%", bottom: "4.8%" } : { left: "3.2%", right: "3.2%", top: "21.5%", bottom: "4.8%" }}>
                    {c.image ? <img className="kc-img" src={c.image} alt="" loading="lazy" decoding="async" draggable={false} style={{ maxWidth: "none", objectPosition: c.focus || "50% 50%" }} /> : <Art c={c} uid={i + "-" + k} />}
                  </div>
                  <div className={"kc-head " + (c.side ? "kc-head-side" : "kc-head-over")}>{c.head}</div>
                  <div className="kc-badge"><i />{c.client}</div>
                  <span className="kc-sheen" />
                  <span className="kc-veil" />
                </div>
              </div>
            ))}
            <button
              type="button"
              className="kc-hit"
              ref={(el) => { hitRefs.current[i] = el }}
              aria-label={c.client + ", " + c.head + ": " + L.abrir}
              onPointerMove={chipMove}
              onClick={() => { if (st.current.drag < 6) openCase(i) }}
            >
              <span className="kc-chip"><i style={{ background: c.frame }} />{c.client}<b>{L.ver}</b></span>
            </button>
          </div>
        ))}
      </div>

      <div className="kc-top">
        <div className="kc-brand">
          <b>{L.marca}</b>
          <span>{L.marcaSub}</span>
        </div>
        <div className="kc-nav">
          <button type="button" className="kc-pill kc-round" aria-label={L.anterior} onClick={() => step(-1)}>{arrow("M15 5l-7 7 7 7")}</button>
          <button type="button" className="kc-pill kc-round" aria-label={L.proximo} onClick={() => step(1)}>{arrow("M9 5l7 7-7 7")}</button>
          <button type="button" className="kc-pill" onClick={() => openCase(active)}>{L.indice}<sup>{N}</sup></button>
          {ctaHref && <a className="kc-pill kc-cta" href={ctaHref}>{L.cta}</a>}
        </div>
      </div>

      <button type="button" className="kc-pill kc-round kc-close" aria-label={L.fechar} onClick={closeCase}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>

      <div className="kc-foot">
        <div className={"kc-meta " + metaPhase}>
          <div className="kc-count">{pad(shown + 1)} <span>/ {pad(N)}</span></div>
          <h3 className="kc-title"><i style={{ background: cur.frame }} />{cur.client}</h3>
          <div className="kc-sub">{cur.line.split(" · ")[1]} <span>· {cur.channels} · {cur.year}</span></div>
          <div className="kc-hint">{L.dica}</div>
        </div>
        <div className="kc-ticks" role="group" aria-label={L.regiao}>
          {cases.map((c, i) => (
            <button key={i} type="button" className="kc-tick" aria-label={L.irPara + " " + c.client} ref={(el) => { tickRefs.current[i] = el }} style={i === active ? { background: c.frame, opacity: 1 } : undefined} onClick={() => goTo(i)} />
          ))}
        </div>
      </div>

      <div className={"kc-detail" + (dOn ? " kc-d-on" : "")} ref={detailRef} aria-live="polite" aria-hidden={open < 0}>
        <div className="kc-eyebrow"><i style={{ background: det.frame }} />{L.caso} {pad(dIdx + 1)} / {pad(N)} · {det.year}</div>
        <h3 className="kc-h2">{det.client}</h3>
        <p className="kc-tag">{det.line.split(" · ")[1]}</p>
        <p className="kc-desc">{det.desc}</p>
        <div className="kc-stats">
          <div><b><CountUp value={det.stat1[0]} run={dOn} /></b><span>{det.stat1[1]}</span></div>
          <div><b><CountUp value={det.stat2[0]} run={dOn} /></b><span>{det.stat2[1]}</span></div>
        </div>
        <ul className="kc-rows">
          <li><span>{L.papel}</span>{det.role}</li>
          <li><span>{L.canais}</span>{det.channels}</li>
        </ul>
        <div className="kc-actions">
          {ctaHref ? <a className="kc-pill kc-cta" href={ctaHref} tabIndex={open < 0 ? -1 : 0}>{L.cta} <span aria-hidden="true">↗</span></a> : <span />}
          <div className="kc-arrows">
            <button type="button" className="kc-pill kc-round" aria-label={L.anterior} tabIndex={open < 0 ? -1 : 0} onClick={() => step(-1)}>{arrow("M15 5l-7 7 7 7")}</button>
            <button type="button" className="kc-pill kc-round" aria-label={L.proximo} tabIndex={open < 0 ? -1 : 0} onClick={() => step(1)}>{arrow("M9 5l7 7-7 7")}</button>
          </div>
        </div>
      </div>
    </div>
  )
}
