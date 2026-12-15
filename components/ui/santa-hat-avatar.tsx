"use client";

import * as React from "react";

export type SantaHatTail = {
  clip: string;
  hole: string;
  origin: number[];
};

export type SantaHatAvatarProps = Omit<React.ComponentProps<"span">, "children"> & {
  hat: string;
  src?: string;
  alt?: string;
  size?: number;
  wearing?: boolean;
  hatScale?: number;
  hatAspect?: number;
  hatAnchor?: number[];
  hatAt?: number[];
  hatRotate?: number;
  tail?: SantaHatTail | false;
  delay?: number;
  speed?: number;
  ring?: boolean;
  nudge?: number;
  onLand?: () => void;
  children?: React.ReactNode;
};

export const SANTA_HAT_TAIL: SantaHatTail = {
  clip: "78.2% 53.5%, 93% 45%, 102% 45%, 102% 102%, 70% 102%, 70% 80%, 76.5% 74.5%, 78.2% 70%",
  hole: "79.45% 56.9%, 94.25% 48.4%, 102% 48.4%, 102% 102%, 73% 102%, 73% 83%, 79% 77.5%, 80% 71%",
  origin: [0.856, 0.4925],
};

const STYLE = `
.sha-root{position:relative;display:inline-block;flex:none;width:var(--sha-size);height:var(--sha-size);vertical-align:middle;line-height:0;-webkit-tap-highlight-color:transparent}
.sha-photo{display:block;width:100%;height:100%;max-width:none;border-radius:50%;object-fit:cover;user-select:none}
.sha-face{display:block;width:100%;height:100%;border-radius:50%;transform-origin:50% 100%}
.sha-root[data-ring="1"] .sha-face{box-shadow:0 0 0 max(1.5px,calc(var(--sha-size) * .04)) rgb(255 255 255 / .92),0 calc(var(--sha-size) * .1) calc(var(--sha-size) * .32) rgb(2 6 30 / .38)}
.sha-hat{position:absolute;left:var(--sha-left);top:var(--sha-top);width:var(--sha-w);height:var(--sha-h);transform-origin:var(--sha-ox) var(--sha-oy);transform:rotate(var(--sha-r));pointer-events:none;filter:drop-shadow(0 calc(var(--sha-size) * .045) calc(var(--sha-size) * .06) rgb(2 6 30 / .42));will-change:transform}
.sha-hat img{position:absolute;inset:0;width:100%;height:100%;max-width:none;user-select:none}
.sha-tail{transform-origin:var(--sha-tx) var(--sha-ty)}
.sha-hat[data-state="off"],.sha-hat[data-state="wait"]{opacity:0;visibility:hidden}
.sha-hat[data-state="drop"]{animation:sha-drop calc(.98s / var(--sha-speed)) linear both}
.sha-hat[data-state="drop"] .sha-tail{animation:sha-swing calc(1.75s / var(--sha-speed)) ease-in-out both}
.sha-hat[data-state="lift"]{animation:sha-lift calc(.46s / var(--sha-speed)) cubic-bezier(.5,0,.9,.5) both}
.sha-hat[data-state="on"][data-nod="1"]{animation:sha-nod calc(.95s / var(--sha-speed)) cubic-bezier(.3,.7,.3,1) both}
.sha-hat[data-state="on"][data-nod="1"] .sha-tail{animation:sha-sway calc(1.3s / var(--sha-speed)) ease-in-out both}
.sha-root[data-state="drop"] .sha-face{animation:sha-dip calc(.98s / var(--sha-speed)) linear both}
@keyframes sha-drop{
0%{opacity:0;transform:translate3d(calc(var(--sha-size) * -.1),calc(var(--sha-size) * -1.55),0) rotate(calc(var(--sha-r) - 24deg));animation-timing-function:cubic-bezier(.55,0,.9,.45)}
12%{opacity:1}
54%{opacity:1;transform:translate3d(0,calc(var(--sha-size) * .035),0) rotate(calc(var(--sha-r) + 3deg)) scale(1.06,.9);animation-timing-function:cubic-bezier(.2,.7,.3,1)}
68%{transform:translate3d(0,calc(var(--sha-size) * -.04),0) rotate(calc(var(--sha-r) - 4.5deg)) scale(.985,1.03);animation-timing-function:cubic-bezier(.4,0,.4,1)}
82%{transform:translate3d(0,0,0) rotate(calc(var(--sha-r) + 2deg));animation-timing-function:cubic-bezier(.4,0,.4,1)}
92%{transform:translate3d(0,0,0) rotate(calc(var(--sha-r) - .8deg))}
100%{opacity:1;transform:translate3d(0,0,0) rotate(var(--sha-r))}
}
@keyframes sha-swing{0%,30%{transform:rotate(-15deg)}38%{transform:rotate(7deg)}52%{transform:rotate(-9deg)}66%{transform:rotate(5deg)}80%{transform:rotate(-2.5deg)}100%{transform:rotate(0deg)}}
@keyframes sha-lift{0%{opacity:1;transform:rotate(var(--sha-r))}100%{opacity:0;transform:translate3d(calc(var(--sha-size) * .16),calc(var(--sha-size) * -1.1),0) rotate(calc(var(--sha-r) + 26deg))}}
@keyframes sha-nod{0%{transform:rotate(var(--sha-r))}26%{transform:translate3d(0,calc(var(--sha-size) * -.05),0) rotate(calc(var(--sha-r) - 11deg))}58%{transform:translate3d(0,0,0) rotate(calc(var(--sha-r) + 3.5deg))}80%{transform:rotate(calc(var(--sha-r) - 1.2deg))}100%{transform:rotate(var(--sha-r))}}
@keyframes sha-sway{0%{transform:rotate(0deg)}22%{transform:rotate(-12deg)}48%{transform:rotate(7deg)}70%{transform:rotate(-4deg)}88%{transform:rotate(1.5deg)}100%{transform:rotate(0deg)}}
@keyframes sha-dip{0%,52%{transform:none}60%{transform:translate3d(0,3.5%,0) scale(1.025,.965)}78%{transform:translate3d(0,-1%,0) scale(.995,1.008)}100%{transform:none}}
@media (prefers-reduced-motion:reduce){.sha-hat,.sha-hat .sha-tail,.sha-root .sha-face{animation:none !important}}
`;

export function SantaHatAvatar({
  hat,
  src,
  alt = "",
  size = 40,
  wearing = true,
  hatScale = 1.04,
  hatAspect = 900 / 717,
  hatAnchor,
  hatAt,
  hatRotate = 4,
  tail = SANTA_HAT_TAIL,
  delay = 0,
  speed = 1,
  ring = true,
  nudge = 0,
  onLand,
  children,
  className,
  style,
  onPointerEnter,
  ...rest
}: SantaHatAvatarProps) {
  const [state, setState] = React.useState(wearing ? "wait" : "off");
  const [nod, setNod] = React.useState(0);
  const landed = React.useRef(onLand);
  landed.current = onLand;
  const current = React.useRef(state);
  current.current = state;

  React.useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!wearing) {
      setState((now) => (now === "off" || now === "wait" ? "off" : reduce ? "off" : "lift"));
      return;
    }
    if (reduce) {
      setState("on");
      return;
    }
    const timer = window.setTimeout(() => {
      if (current.current === "on" || current.current === "drop") return;
      setNod(0);
      setState("drop");
    }, Math.max(0, delay));
    return () => window.clearTimeout(timer);
  }, [wearing, delay]);

  React.useEffect(() => {
    if (nudge > 0 && current.current === "on") setNod((n) => n + 1);
  }, [nudge]);

  const anchorX = hatAnchor?.[0] ?? 0.38;
  const anchorY = hatAnchor?.[1] ?? 0.72;
  const atX = hatAt?.[0] ?? 0.56;
  const atY = hatAt?.[1] ?? 0.17;
  const width = size * hatScale;
  const height = width / hatAspect;
  const vars = {
    "--sha-size": `${size}px`,
    "--sha-w": `${width}px`,
    "--sha-h": `${height}px`,
    "--sha-left": `${size * atX - width * anchorX}px`,
    "--sha-top": `${size * atY - height * anchorY}px`,
    "--sha-ox": `${anchorX * 100}%`,
    "--sha-oy": `${anchorY * 100}%`,
    "--sha-r": `${hatRotate}deg`,
    "--sha-speed": String(Math.max(0.1, speed)),
    "--sha-tx": `${(tail ? (tail.origin[0] ?? 0.5) : 0.5) * 100}%`,
    "--sha-ty": `${(tail ? (tail.origin[1] ?? 0.5) : 0.5) * 100}%`,
    ...style,
  } as React.CSSProperties;

  return (
    <span
      className={["sha-root", className].filter(Boolean).join(" ")}
      style={vars}
      data-state={state}
      data-ring={ring ? "1" : "0"}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse" && state === "on") setNod((n) => n + 1);
        onPointerEnter?.(event);
      }}
      {...rest}
    >
      <style>{STYLE}</style>
      <span className="sha-face">{children ?? <img className="sha-photo" src={src} alt={alt} draggable={false} />}</span>
      <span
        key={nod}
        className="sha-hat"
        aria-hidden="true"
        data-state={state}
        data-nod={nod > 0 ? "1" : "0"}
        onAnimationEnd={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.animationName === "sha-drop") {
            setState("on");
            landed.current?.();
          }
          if (event.animationName === "sha-lift") setState("off");
        }}
      >
        <img src={hat} alt="" draggable={false} style={tail ? { clipPath: `polygon(evenodd, -4% -4%, 104% -4%, 104% 104%, -4% 104%, -4% -4%, ${tail.hole}, ${tail.hole.split(",")[0] ?? ""})` } : undefined} />
        {tail ? <img className="sha-tail" src={hat} alt="" draggable={false} style={{ clipPath: `polygon(${tail.clip})` }} /> : null}
      </span>
    </span>
  );
}

export default SantaHatAvatar;
