"use client";

import { useMovimentoReduzido } from "@/lib/use-movimento-reduzido";
import { useEffect, useId, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
  type Variants,
} from "motion/react";
import { ArrowDownRight, ArrowRight, BrickWall, MapPin, Sunset, Wind, type LucideIcon } from "lucide-react";

/*
 * "Stone House": um site de exemplo em que um filme de drone avança conforme a página rola (a rolagem é a agulha do
 * filme). Base: stone-house-scroll-hero do 21st.dev. Na Aura ele é o site que o Aura Code "monta" na demonstração
 * "A Aura em uso" da página inicial: abre em /exemplos/casa-de-pedra, dentro de um iframe, e a demonstração rola a
 * página sozinha.
 *
 * O que mudou em relação ao original:
 * - Biblioteca "motion" (a mesma API do framer-motion, que o projeto já usa).
 * - Sem som (é uma demonstração muda, e assim nada de áudio é baixado).
 * - Textos em português e inglês (prop `lang`). A casa, o lugar e os textos são inventados, como no original.
 * - Fontes do site (next/font, sem Google Fonts no navegador): variáveis --font-albert e --font-instrument.
 * - O filme e as fotos continuam no CDN do 21st.dev (liberado na CSP só para /exemplos/).
 */

const FILM_WEBM = "https://cdn.21st.dev/assets/mirror/4c/4c594a34f2035ac399de31da4c17607a0f8a8600cad555451525ded5bb3f8a5c.webm";
const FILM_MP4 = "https://cdn.21st.dev/assets/mirror/01/017004afe0dc52afeb6159a3010f446361e896494c8637257e4e0d91092914ac.mp4";
const POSTER = "https://cdn.21st.dev/assets/mirror/5e/5e3468966ae011262943ae095525fd2c599d358d364644081cba993be3f6aaf1.webp";
const FIRST_IMAGE = "https://cdn.21st.dev/assets/mirror/95/95c4186c76ab5d51e83e0c8ba312f095ef5d0e01e452a775752bd717fe8a4108.webp";

const ANCHOR_DETAILS = "stone-house-details";
const ANCHOR_HOUSE = "stone-house-residence";

type Lang = "pt" | "en";

const COPY = {
  pt: {
    brand: "Casa de Pedra",
    private: "Residência particular",
    place: "Morne Clair · Costa de Sotavento",
    placeShort: "Morne Clair · Caribe",
    one: ["Feita do", "próprio chão."],
    material: "Material",
    stone: ["Um material.", "Cem jeitos", "de segurar a luz."],
    stoneNote: "Pedra local",
    shade: "Sombra",
    elements: "Elementos",
    words: [
      ["Pedra", "Massa"],
      ["Sombra", "Filtro"],
      ["Ar", "Vazio"],
    ],
    light: "Luz",
    lightLine: ["Entre a pedra", "e a luz."],
    end: ["Feita para", "o calor."],
    endText: "Uma casa moldada por pedra, sombra e ar.",
    explore: "Conheça a casa",
    house: "A casa",
    houseLine: ["Uma casa moldada", "pelo que já estava aqui."],
    houseText: "Pedra da encosta, um telhado fundo o bastante para guardar a sombra e vidro que desliza para deixar entrar o ar do mar.",
    residence: "A residência",
    ask: "Consultar datas",
    filmLabel: "Voo de câmera sobre uma encosta com mata acima do mar, subindo degraus de pedra até um terraço, atravessando uma casa de telhado de madeira e paredes de vidro e saindo sobre uma piscina de borda infinita em direção a dois picos.",
    posterAlt: "Dois picos verdes saindo do mar ao entardecer, vistos de uma encosta com mata",
    data: [
      ["Lugar", "Morne Clair, na costa de sotavento"],
      ["Material", "Pedra local, madeira escura, vidro"],
      ["Clima", "Sombra do telhado, ar pelo vidro"],
      ["Orientação", "Oeste, para os picos ao pôr do sol"],
    ],
    rooms: [
      ["Escadaria", "Degraus de pedra subindo do jardim, cortados da encosta onde a casa está.", "Degraus largos de pedra levando a um terraço e a um pavilhão de vidro sob um telhado plano de madeira"],
      ["Sala", "Sob o telhado de madeira, atrás de vidros que deslizam em três lados.", "Sala baixa com um sofá comprido, teto de madeira e paredes de vidro para a mata"],
      ["Terraço", "Piso de pedra até a beira da água, duas espreguiçadeiras e os picos.", "Duas espreguiçadeiras num terraço de pedra diante de uma borda infinita e dois picos verdes"],
      ["Piscina", "Uma borda de água parada, no nível do mar logo depois.", "Piscina de borda infinita encontrando o mar, com dois picos verdes do outro lado da baía"],
    ],
  },
  en: {
    brand: "Stone House",
    private: "Private residence",
    place: "Morne Clair · Leeward Coast",
    placeShort: "Morne Clair · West Indies",
    one: ["Built from", "the ground itself."],
    material: "Material",
    stone: ["One material.", "A hundred ways", "to hold light."],
    stoneNote: "Local stone",
    shade: "Shade",
    elements: "Elements",
    words: [
      ["Stone", "Mass"],
      ["Shadow", "Filter"],
      ["Air", "Void"],
    ],
    light: "Light",
    lightLine: ["Between stone", "and light."],
    end: ["Made for", "the heat."],
    endText: "A house shaped by stone, shade and air.",
    explore: "Explore the house",
    house: "The house",
    houseLine: ["A house shaped", "by what was already here."],
    houseText: "Stone from the ridge, a roof deep enough to hold the shade, and glass that slides away for the air off the sea.",
    residence: "The residence",
    ask: "Ask about dates",
    filmLabel: "A camera flight over a forested ridge above the sea, up stone steps onto a terrace, through a house with a deep timber roof and glass walls, and out over an infinity pool towards two steep peaks",
    posterAlt: "Two steep green peaks rising from the sea at dusk, seen from a forested ridge",
    data: [
      ["Place", "Morne Clair, on the leeward coast"],
      ["Material", "Local stone, dark timber, glass"],
      ["Climate", "Shade from the roof, air through the glass"],
      ["Orientation", "West, towards the peaks at sunset"],
    ],
    rooms: [
      ["Steps", "Stone steps up from the garden, cut from the ridge the house stands on.", "Wide stone steps leading up to a terrace and a glass pavilion under a flat timber roof"],
      ["Main room", "Under the timber roof, behind glass that slides away on three sides.", "A low living room with a long sofa, a timber ceiling and glass walls onto the forest"],
      ["Terrace", "Stone paving to the edge of the water, two loungers and the peaks.", "Two loungers on a stone terrace in front of an infinity edge and two green peaks"],
      ["Pool", "An edge of still water, level with the sea beyond it.", "An infinity pool meeting the sea, with two steep green peaks across the bay"],
    ],
  },
} as const;
type Copy = (typeof COPY)[Lang];

const DATA_ICONS: LucideIcon[] = [MapPin, BrickWall, Wind, Sunset];
const ROOM_IMAGES = [
  "https://cdn.21st.dev/assets/mirror/d0/d05fd26427cda1b18c53104b7cc0fb7ca1ef0f5bf0cd9d72ec764935bda71ec3.webp",
  "https://cdn.21st.dev/assets/mirror/4b/4b2b5e40828b5e0ac6f0fb1a22ea64c0f6bea75842fe9e236c134cb365171df7.webp",
  "https://cdn.21st.dev/assets/mirror/71/719598a3fcf6cb3f7eebe9dfa2fdeb86536775d56411fb997e8406e2034b9734.webp",
  "https://cdn.21st.dev/assets/mirror/cf/cfd49212284fdb853f85d5fcc480b65c05a5f89b60f4632d62b4675551a74029.webp",
];

/** Segundo do filme em que a câmera para. */
const HALT = 19.85;

/* Rolagem (0 a 1) contra segundos do filme: trechos planos onde se lê, íngremes onde a câmera viaja. */
const TRAVEL: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.04, 0.35],
  [0.16, 2.5],
  [0.25, 5.7],
  [0.3, 6.25],
  [0.35, 6.9],
  [0.48, 10.9],
  [0.555, 11.2],
  [0.625, 11.45],
  [0.66, 11.85],
  [0.71, 14.2],
  [0.77, 16.1],
  [0.82, 16.9],
  [0.86, 17.6],
  [0.93, 18.75],
  [0.96, HALT],
  [1, HALT],
];

/* Altura da borda da piscina no quadro, segundo a segundo (a última frase sobe por trás dela). */
const EDGE: readonly (readonly [number, number])[] = [
  [16.4, 0.611],
  [16.8, 0.625],
  [17.2, 0.645],
  [17.6, 0.672],
  [17.9, 0.705],
  [18.1, 0.735],
  [18.3, 0.776],
  [18.45, 0.815],
  [18.6, 0.862],
  [18.7, 0.912],
  [18.8, 0.978],
  [18.9, 1.08],
];
const edgeAt = (time: number) => {
  if (time <= EDGE[0][0]) return EDGE[0][1];
  for (let i = 0; i < EDGE.length - 1; i += 1) {
    const [t0, y0] = EDGE[i];
    const [t1, y1] = EDGE[i + 1];
    if (time <= t1) return y0 + ((y1 - y0) * (time - t0)) / (t1 - t0);
  }
  return 2;
};

/* Montantes da parede de vidro: cada palavra fica à direita de um deles. */
const POST: readonly (readonly [number, number, number, number])[] = [
  [10.9, 0.2, 0.491, 0.745],
  [11.0, 0.211, 0.497, 0.756],
  [11.1, 0.224, 0.504, 0.768],
  [11.2, 0.229, 0.507, 0.774],
  [11.3, 0.234, 0.51, 0.779],
  [11.45, 0.236, 0.511, 0.78],
];
const postOffset = (time: number, i: 1 | 2 | 3) => {
  const rest = POST[POST.length - 1][i];
  if (time <= POST[0][0]) return POST[0][i] - rest;
  for (let j = 0; j < POST.length - 1; j += 1) {
    const a = POST[j];
    const b = POST[j + 1];
    if (time <= b[0]) return a[i] + ((b[i] - a[i]) * (time - a[0])) / (b[0] - a[0]) - rest;
  }
  return 0;
};

const COLUMN = "(max-width: 767px), (max-aspect-ratio: 4/3)";
const FRAME_RATE = 24;
const DENSITY: readonly (readonly [number, number, number])[] = [
  [138, 162, 3],
  [256, 275, 4],
];
const fileImage = (time: number) => {
  const image = time * FRAME_RATE;
  let n = image;
  for (const [from, to, factor] of DENSITY) n += Math.min(Math.max(image - from, 0), to - from) * (factor - 1);
  return n;
};
const HALT_FILE = fileImage(HALT) / FRAME_RATE;

/* Tangentes de uma cúbica monótona por TRAVEL: a velocidade muda sem trancos. */
const TANGENTS = (() => {
  const n = TRAVEL.length;
  const d: number[] = [];
  for (let i = 0; i < n - 1; i += 1) d.push((TRAVEL[i + 1][1] - TRAVEL[i][1]) / (TRAVEL[i + 1][0] - TRAVEL[i][0]));
  const m = new Array<number>(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i += 1) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i += 1) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return m;
})();

const filmTime = (p: number) => {
  let i = 0;
  while (i < TRAVEL.length - 2 && p > TRAVEL[i + 1][0]) i += 1;
  const [x0, y0] = TRAVEL[i];
  const [x1, y1] = TRAVEL[i + 1];
  const h = x1 - x0;
  const t = Math.min(1, Math.max(0, (p - x0) / h));
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * TANGENTS[i] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * TANGENTS[i + 1];
};

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const gentle = (t: number) => t * t * (3 - 2 * t);

const STAIRS = [0.862, 0.935] as const;
const EDGE_AT_START = edgeAt(filmTime(STAIRS[0]));

const curve = (points: readonly (readonly [number, number])[], p: number) => {
  if (p <= points[0][0]) return points[0][1];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (p <= x1) return y0 + (y1 - y0) * gentle((p - x0) / (x1 - x0));
  }
  return points[points.length - 1][1];
};

const EXPOSURE = [
  [0.34, 0],
  [0.4, 0.1],
  [0.64, 0.1],
  [0.69, 0],
  [0.74, 0],
  [0.795, 0.22],
  [0.855, 0.22],
  [0.93, 0.1],
  [1, 0.12],
] as const;
const EXPOSURE_NARROW = [
  [0, 0],
  [0.035, 0.22],
  [0.14, 0.22],
  [0.19, 0],
  [0.22, 0],
  [0.26, 0.3],
  [0.335, 0.3],
  [0.37, 0.14],
  [0.47, 0.14],
  [0.51, 0.34],
  [0.655, 0.34],
  [0.7, 0],
  [0.74, 0],
  [0.79, 0.34],
  [0.86, 0.34],
  [0.93, 0.22],
  [1, 0.24],
] as const;
const EXPOSURE_COLUMN = [
  [0.47, 0],
  [0.505, 0.3],
  [0.64, 0.3],
  [0.69, 0],
] as const;

type WindowPane = { enter: readonly [number, number]; exit?: readonly [number, number] };

/* Quando cada texto está na tela, em progresso de rolagem. */
const BEATS = {
  brand: [{ enter: [0.004, 0.03], exit: [0.155, 0.2] }, { enter: [0.935, 0.955] }],
  privateNote: [{ enter: [0.028, 0.052], exit: [0.155, 0.2] }, { enter: [0.94, 0.96] }],
  place: [{ enter: [0.012, 0.04], exit: [0.155, 0.2] }],
  one: [{ enter: [0.03, 0.06], exit: [0.125, 0.17] }],
  stoneNumber: [{ enter: [0.255, 0.275], exit: [0.32, 0.35] }],
  stoneSentence: [{ enter: [0.26, 0.28], exit: [0.32, 0.35] }],
  stoneNote: [{ enter: [0.272, 0.292], exit: [0.318, 0.348] }],
  shadow: [{ enter: [0.385, 0.405], exit: [0.445, 0.475] }],
  wordHead: [{ enter: [0.49, 0.51], exit: [0.628, 0.66] }],
  wordStone: [{ enter: [0.49, 0.51], exit: [0.628, 0.66] }],
  wordShadow: [{ enter: [0.525, 0.545], exit: [0.628, 0.66] }],
  wordAir: [{ enter: [0.56, 0.58], exit: [0.628, 0.66] }],
  light: [{ enter: [0.785, 0.805], exit: [0.835, 0.865] }],
  endPlace: [{ enter: [0.93, 0.95] }],
  endText: [{ enter: [0.94, 0.96] }],
  cta: [{ enter: [0.945, 0.965] }],
} satisfies Record<string, readonly WindowPane[]>;

type Name = keyof typeof BEATS;

const DAMPING: Partial<Record<Name, readonly (readonly [number, number])[]>> = {
  wordStone: [
    [0.525, 1],
    [0.545, 0.3],
    [0.592, 0.3],
    [0.607, 1],
  ],
  wordShadow: [
    [0.56, 1],
    [0.58, 0.3],
    [0.592, 0.3],
    [0.607, 1],
  ],
};

const INTERACTIVE: ReadonlySet<Name> = new Set(["cta"]);
const STAGGER = 0.006;
const SOFT = [0.22, 1, 0.36, 1] as const;

const SEQUENCE: Variants = { exit: {}, shown: { transition: { staggerChildren: 0.09, delayChildren: 0.1 } } };
const PIECE: Variants = { exit: { opacity: 0, y: 18 }, shown: { opacity: 1, y: 0, transition: { duration: 0.9, ease: SOFT } } };
const ROW: Variants = { exit: { y: "108%" }, shown: { y: "0%", transition: { duration: 1, ease: SOFT } } };

const Rows = ({ rows }: { rows: readonly string[] }) => (
  <>
    {rows.map((z) => (
      <span className="sh-z" key={z}>
        <span className="sh-zi">{z}</span>
      </span>
    ))}
  </>
);

const risen = (s: number, i: number) => (i <= 0 ? 1 : gentle(clamp((s - (i - 1) - 0.22) / 0.6)));

function Sheet({ step, i, last, image, alt }: { step: MotionValue<number>; i: number; last: boolean; image: string; alt: string }) {
  const y = useTransform(step, (s) => {
    const up = (1 - risen(s, i)) * 100;
    const next = last ? 0 : risen(s, i + 1) * 14;
    return `${(up - next).toFixed(3)}%`;
  });
  const inner = useTransform(step, (s) => `${(-(1 - risen(s, i)) * 68).toFixed(3)}%`);
  const proximity = useTransform(step, (s) => 1.1 - 0.1 * risen(s, i));
  const shadow = useTransform(step, (s) => (last ? 0 : risen(s, i + 1) * 0.55));
  return (
    <motion.div className="sh-sheet" style={{ y, zIndex: i }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <motion.img src={image} alt={alt} loading={i === 0 ? "eager" : "lazy"} decoding="async" style={{ y: inner, scale: proximity }} />
      <motion.span className="sh-shadow" style={{ opacity: shadow }} aria-hidden />
    </motion.div>
  );
}

function Residence({ c }: { c: Copy }) {
  const segment = useRef<HTMLDivElement>(null);
  const { scrollYProgress: run } = useScroll({ target: segment, offset: ["start start", "end end"] });
  const { scrollYProgress: arrival } = useScroll({ target: segment, offset: ["start end", "start start"] });
  const soft = useSpring(run, { stiffness: 170, damping: 32, mass: 0.4, restDelta: 0.0004 });
  const step = useTransform(soft, (v) => v * (c.rooms.length - 1));
  const size = useTransform(arrival, [0, 1], [0.9, 1]);
  const [active, setActive] = useState(0);
  useMotionValueEvent(step, "change", (s) => {
    const n = Math.min(c.rooms.length - 1, Math.max(0, Math.floor(s + 0.48)));
    setActive((alt) => (alt === n ? alt : n));
  });

  return (
    <div className="sh-house" id={ANCHOR_HOUSE} tabIndex={-1} ref={segment}>
      <div className="sh-stage">
        <motion.div className="sh-window-pane" style={{ scale: size }}>
          {c.rooms.map(([name, , alt], i) => (
            <Sheet key={name} step={step} i={i} last={i === c.rooms.length - 1} image={ROOM_IMAGES[i]} alt={alt} />
          ))}
        </motion.div>
        <motion.div className="sh-index" variants={SEQUENCE} initial="exit" whileInView="shown" viewport={{ once: true, margin: "0px 0px -20% 0px" }}>
          <motion.span className="sh-small" variants={PIECE}>
            {c.residence}
          </motion.span>
          <motion.ol className="sh-names" variants={SEQUENCE}>
            {c.rooms.map(([name], i) => (
              <motion.li className="sh-name" key={name} data-on={active === i} aria-current={active === i ? "step" : undefined} variants={PIECE}>
                <small>0{i + 1}</small>
                {name}
              </motion.li>
            ))}
          </motion.ol>
          <motion.div className="sh-description" variants={PIECE} aria-live="polite">
            {c.rooms.map(([name, text], i) => (
              <p key={name} data-on={active === i} aria-hidden={active !== i}>
                {text}
              </p>
            ))}
          </motion.div>
          <motion.a className="sh-request" href={`#${ANCHOR_DETAILS}`} variants={PIECE}>
            <span className="sh-request-word">
              <span>{c.ask}</span>
              <span aria-hidden>{c.ask}</span>
            </span>
            <ArrowRight size={16} strokeWidth={1.6} aria-hidden />
          </motion.a>
        </motion.div>
      </div>
    </div>
  );
}

const Stills = ({ c }: { c: Copy }) => (
  <div className="sh-stills" id={ANCHOR_HOUSE} tabIndex={-1}>
    {c.rooms.map(([name, text, alt], i) => (
      <figure key={name}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ROOM_IMAGES[i]} alt={alt} loading="lazy" decoding="async" />
        <figcaption>
          <b>{name}</b>
          <p>{text}</p>
        </figcaption>
      </figure>
    ))}
  </div>
);

const STILE = `
.stone-house {
  --sh-ink: #1d1a16;
  --sh-bright: #f5efe6;
  --sh-base: #11100d;
  --sh-w: max(100vw, 177.78svh);
  --sh-h: max(100svh, 56.25vw);
  --sh-edge: clamp(20px, 3.4vw, 64px);
  position: relative;
  background: var(--sh-base);
  color: var(--sh-bright);
  font-family: var(--font-albert), system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}
.stone-house *, .stone-house *::before, .stone-house *::after { box-sizing: border-box; }
.stone-house .sh-segment { position: relative; height: 780svh; }
.stone-house .sh-frame { position: sticky; top: 0; height: 100svh; overflow: hidden; background: var(--sh-base); }
.stone-house .sh-film { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transform-origin: 56% 46%; }
.stone-house .sh-exposure, .stone-house .sh-handover, .stone-house .sh-grain { position: absolute; inset: 0; pointer-events: none; }
.stone-house .sh-exposure { background: #0c0b09; opacity: 0; }
.stone-house .sh-grain { opacity: 0.55; background-repeat: repeat; image-rendering: pixelated; }
.stone-house .sh-handover {
  top: auto; height: 42%; opacity: 0;
  background: linear-gradient(to bottom, rgba(17,16,13,0) 0%, rgba(17,16,13,0.02) 12%, rgba(17,16,13,0.08) 24%, rgba(17,16,13,0.18) 36%, rgba(17,16,13,0.33) 48%, rgba(17,16,13,0.52) 60%, rgba(17,16,13,0.72) 72%, rgba(17,16,13,0.88) 84%, rgba(17,16,13,0.97) 93%, rgb(17,16,13) 100%);
}
.stone-house .sh-part { position: absolute; z-index: 2; pointer-events: none; }
.stone-house .sh-part a, .stone-house .sh-part button { pointer-events: auto; }
.stone-house .sh-z { display: block; overflow: hidden; overflow: clip; padding: 0.12em 0.14em 0.22em; margin: -0.12em -0.14em -0.22em; }
.stone-house .sh-zi { display: block; }
.stone-house .sh-ink { color: var(--sh-ink); }
.stone-house .sh-light { color: var(--sh-bright); }
.stone-house .sh-left { left: clamp(var(--sh-edge), calc((100vw - var(--sh-w)) / 2 + var(--x) * var(--sh-w)), 70vw); }
.stone-house .sh-right { right: max(var(--sh-edge), calc((100vw - var(--sh-w)) / 2 + var(--xr) * var(--sh-w))); }
.stone-house .sh-top { top: max(28px, calc((100svh - var(--sh-h)) / 2 + var(--y) * var(--sh-h))); }
.stone-house .sh-bottom { bottom: max(32px, calc((100svh - var(--sh-h)) / 2 + var(--yb) * var(--sh-h))); }
.stone-house .sh-left.sh-frei { left: calc((100vw - var(--sh-w)) / 2 + var(--x) * var(--sh-w)); }
.stone-house .sh-small { display: block; font-size: 11px; font-weight: 550; letter-spacing: 0.18em; line-height: 1.4; text-transform: uppercase; }
.stone-house .sh-small b { font-weight: 600; }
.stone-house .sh-brand, .stone-house .sh-place { top: clamp(20px, 3.4svh, 38px); }
.stone-house .sh-brand { left: var(--sh-edge); }
.stone-house .sh-brand .sh-brand-name { display: block; font-size: 12px; font-weight: 600; letter-spacing: 0.22em; text-transform: uppercase; }
.stone-house .sh-private { left: var(--sh-edge); top: calc(clamp(20px, 3.4svh, 38px) + 22px); opacity: 0.72; }
.stone-house .sh-place { left: 50%; translate: -50% 0; white-space: nowrap; opacity: 0.8; }
.stone-house .sh-one p { margin: 0; font-size: clamp(38px, 4.1vw, 80px); font-weight: 400; line-height: 1.06; letter-spacing: -0.028em; }
.stone-house .sh-sentence { margin: 14px 0 0; font-size: clamp(24px, 2.2vw, 42px); font-weight: 430; line-height: 1.22; letter-spacing: -0.016em; }
.stone-house .sh-note { opacity: 0.8; }
.stone-house .sh-word { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
.stone-house .sh-word strong { font-size: clamp(38px, calc(var(--sh-w) * 0.036), 96px); font-weight: 360; line-height: 1; letter-spacing: 0.05em; text-transform: uppercase; }
.stone-house .sh-word .sh-small { opacity: 0.9; }
.stone-house .sh-achse { translate: -50% 0; text-align: center; }
.stone-house .sh-serif { margin: 14px 0 0; font-family: var(--font-instrument), Georgia, serif; font-weight: 400; letter-spacing: -0.012em; }
.stone-house .sh-light-sentence { font-size: clamp(52px, 5.4vw, 104px); line-height: 1.02; }
.stone-house .sh-end { display: flex; align-items: flex-end; gap: clamp(28px, 3.4vw, 64px); }
.stone-house .sh-end-sentence { font-size: clamp(60px, 6.6vw, 128px); line-height: 1; }
.stone-house .sh-stairs { opacity: 0; }
.stone-house .sh-end-text { margin: 20px 0 0; font-size: 16px; line-height: 1.5; color: rgba(245, 239, 230, 0.76); }
.stone-house .sh-cta { position: relative; flex: none; }
.stone-house .sh-cta a { position: relative; display: grid; place-items: center; width: clamp(108px, 7vw, 136px); aspect-ratio: 1; border-radius: 50%; color: var(--sh-bright); transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1); }
.stone-house .sh-cta a::before { content: ""; position: absolute; inset: 0; border-radius: 50%; border: 1px solid rgba(245, 239, 230, 0.5); transition: border-color 0.4s ease; }
.stone-house .sh-ring { position: absolute; inset: 0; width: 100%; height: 100%; animation: sh-drehen 60s linear infinite; }
.stone-house .sh-ring text { fill: currentColor; font-size: 7.4px; font-weight: 500; letter-spacing: 0.2em; text-transform: uppercase; }
.stone-house .sh-cta svg.sh-arrow { transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1); }
.stone-house .sh-cta a:hover { transform: scale(1.03); }
.stone-house .sh-cta a:hover::before { border-color: rgba(245, 239, 230, 0.9); }
.stone-house .sh-cta a:hover svg.sh-arrow { transform: translate(2px, 2px); }
.stone-house a:focus-visible { outline: 1px solid currentColor; outline-offset: 6px; }
.stone-house [tabindex="-1"]:focus { outline: none; }
@keyframes sh-drehen { to { transform: rotate(360deg); } }
.stone-house .sh-after { position: relative; }
.stone-house .sh-after > .sh-grain { z-index: 3; }
.stone-house .sh-after::before { content: ""; position: absolute; z-index: 2; left: 0; right: 0; top: -3px; height: 4px; background: var(--sh-base); pointer-events: none; }
.stone-house .sh-next { position: relative; padding: clamp(150px, 28svh, 320px) var(--sh-edge) clamp(130px, 22svh, 260px); scroll-margin-top: 0; }
.stone-house .sh-next-head { display: grid; grid-template-columns: minmax(0, 6fr) minmax(0, 4fr); gap: 0 clamp(32px, 6vw, 120px); align-items: end; max-width: 1320px; }
.stone-house .sh-next-head > .sh-small { grid-column: 1 / -1; margin-bottom: 26px; color: rgba(245, 239, 230, 0.42); }
.stone-house .sh-next-sentence { margin: 0; font-size: clamp(34px, 3.7vw, 68px); font-weight: 380; line-height: 1.1; letter-spacing: -0.028em; }
.stone-house .sh-next-text { margin: 0 0 0.5em; max-width: 36ch; font-size: 16px; line-height: 1.65; color: rgba(245, 239, 230, 0.56); }
.stone-house .sh-data { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 56px clamp(28px, 4vw, 80px); max-width: 1320px; margin: clamp(110px, 18svh, 220px) 0 0; }
.stone-house .sh-datum { display: grid; align-content: start; gap: 10px; }
.stone-house .sh-datum svg { display: block; margin-bottom: 14px; color: rgba(245, 239, 230, 0.4); transition: color 0.4s ease, transform 0.6s cubic-bezier(0.22, 1, 0.36, 1); }
.stone-house .sh-datum dt { color: rgba(245, 239, 230, 0.4); transition: color 0.4s ease; }
.stone-house .sh-datum dd { margin: 0; max-width: 24ch; font-size: clamp(16px, 1.15vw, 19px); font-weight: 400; line-height: 1.45; color: rgba(245, 239, 230, 0.76); transition: font-weight 0.45s ease, color 0.4s ease; }
.stone-house .sh-datum:hover svg { color: var(--sh-bright); transform: translateY(-3px); }
.stone-house .sh-datum:hover dt { color: rgba(245, 239, 230, 0.72); }
.stone-house .sh-datum:hover dd { font-weight: 520; color: var(--sh-bright); }
.stone-house .sh-house { position: relative; height: calc(100svh + 3 * 85svh); }
.stone-house .sh-stage { position: sticky; top: 0; height: 100svh; display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 4fr); gap: clamp(32px, 5vw, 104px); align-items: center; padding: clamp(28px, 7svh, 88px) var(--sh-edge); }
.stone-house .sh-window-pane { position: relative; height: min(74svh, 50vw); overflow: hidden; border-radius: 12px; background: #0c0b09; transform-origin: 50% 60%; }
.stone-house .sh-sheet { position: absolute; inset: 0; overflow: hidden; will-change: transform; }
.stone-house .sh-sheet img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; will-change: transform; }
.stone-house .sh-shadow { position: absolute; inset: 0; background: #0c0b09; opacity: 0; }
.stone-house .sh-index > .sh-small { color: rgba(245, 239, 230, 0.42); }
.stone-house .sh-names { display: grid; gap: 2px; margin: 30px 0 0; padding: 0; list-style: none; }
.stone-house .sh-name { display: flex; align-items: baseline; gap: 18px; font-size: clamp(34px, 3.3vw, 60px); font-weight: 330; line-height: 1.14; letter-spacing: -0.03em; color: rgba(245, 239, 230, 0.22); transition: color 0.7s ease, font-weight 0.7s ease; }
.stone-house .sh-name small { min-width: 2.2em; font-size: 11px; font-weight: 550; letter-spacing: 0.16em; transition: color 0.7s ease; }
.stone-house .sh-name[data-on="true"] { color: var(--sh-bright); font-weight: 420; }
.stone-house .sh-description { display: grid; max-width: 34ch; margin-top: clamp(26px, 4.5svh, 48px); }
.stone-house .sh-description p { grid-area: 1 / 1; margin: 0; font-size: 16px; line-height: 1.6; color: rgba(245, 239, 230, 0.62); opacity: 0; transform: translate3d(0, 10px, 0); transition: opacity 0.45s ease, transform 0.8s cubic-bezier(0.22, 1, 0.36, 1); }
.stone-house .sh-description p[data-on="true"] { opacity: 1; transform: none; transition-delay: 0.12s; }
.stone-house .sh-request { display: inline-flex; align-items: center; gap: 12px; margin-top: clamp(34px, 6svh, 64px); padding: 14px 20px 14px 22px; border-radius: 8px; background: linear-gradient(180deg, #f8f3ec 0%, #ece4d8 100%); color: #16140f; font-size: 15px; font-weight: 500; text-decoration: none; }
.stone-house .sh-request-word { display: grid; overflow: hidden; height: 1.3em; line-height: 1.3; }
.stone-house .sh-request-word span { grid-area: 1 / 1; transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1); }
.stone-house .sh-request-word span + span { transform: translateY(110%); }
.stone-house .sh-request:hover .sh-request-word span:first-child, .stone-house .sh-request:focus-visible .sh-request-word span:first-child { transform: translateY(-110%); }
.stone-house .sh-request:hover .sh-request-word span + span, .stone-house .sh-request:focus-visible .sh-request-word span + span { transform: none; }
.stone-house .sh-request svg { transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1); }
.stone-house .sh-request:hover svg, .stone-house .sh-request:focus-visible svg { transform: translateX(3px); }
.stone-house .sh-stills { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 56px clamp(24px, 3vw, 48px); padding: clamp(60px, 12svh, 140px) var(--sh-edge) clamp(110px, 18svh, 220px); }
.stone-house .sh-stills figure { margin: 0; }
.stone-house .sh-stills img { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: cover; border-radius: 10px; }
.stone-house .sh-stills figcaption { margin-top: 18px; }
.stone-house .sh-stills b { display: block; font-size: 22px; font-weight: 420; letter-spacing: -0.015em; }
.stone-house .sh-stills p { margin: 6px 0 0; max-width: 40ch; font-size: 15px; line-height: 1.6; color: rgba(245, 239, 230, 0.62); }
.stone-house.sh-calm .sh-segment { height: 100svh; }
.stone-house.sh-calm .sh-frame { position: relative; }
.stone-house.sh-calm .sh-handover { opacity: 1; }
.stone-house.sh-calm .sh-ring { animation: none; }
@media (max-width: 900px) {
  .stone-house .sh-next-head { grid-template-columns: minmax(0, 1fr); gap: 28px; }
  .stone-house .sh-next-head > .sh-small { margin-bottom: 0; }
  .stone-house .sh-data { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 52px 28px; }
  .stone-house .sh-house { height: calc(100svh + 3 * 75svh); }
  .stone-house .sh-stage { grid-template-columns: minmax(0, 1fr); align-content: center; gap: 26px; padding: 18px 20px calc(env(safe-area-inset-bottom, 0px) + 22px); }
  .stone-house .sh-window-pane { height: 44svh; border-radius: 10px; }
  .stone-house .sh-names { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 16px; margin-top: 16px; }
  .stone-house .sh-name { gap: 10px; font-size: 26px; }
  .stone-house .sh-name small { min-width: 0; font-size: 10px; }
  .stone-house .sh-description { margin-top: 16px; }
  .stone-house .sh-description p { font-size: 15px; }
  .stone-house .sh-request { margin-top: 22px; }
  .stone-house .sh-stills { grid-template-columns: minmax(0, 1fr); padding: 0 20px 110px; }
}
@media (max-width: 560px) {
  .stone-house .sh-data { grid-template-columns: minmax(0, 1fr); gap: 44px; }
  .stone-house .sh-datum { grid-template-columns: 34px minmax(0, 1fr); column-gap: 14px; }
  .stone-house .sh-datum svg { grid-row: span 2; margin: 1px 0 0; }
}
@media (max-width: 900px) and (max-height: 700px) { .stone-house .sh-window-pane { height: 38svh; } }
@media (max-width: 767px) {
  .stone-house .sh-segment { height: 620svh; }
  .stone-house .sh-part.sh-left, .stone-house .sh-part.sh-right { left: 20px; right: 20px; }
  .stone-house .sh-part.sh-top, .stone-house .sh-part.sh-bottom { top: auto; bottom: calc(env(safe-area-inset-bottom, 0px) + 11svh); }
  .stone-house .sh-part.sh-ink { color: var(--sh-bright); }
  .stone-house .sh-place { display: none; }
  .stone-house .sh-end { flex-direction: column; align-items: flex-start; gap: 24px; }
  .stone-house .sh-achse { translate: none; text-align: left; }
}
@media ${COLUMN} {
  .stone-house .sh-part.sh-row { left: var(--sh-edge); right: auto; top: auto; color: var(--sh-bright); }
  .stone-house .sh-row.sh-word strong { font-size: clamp(38px, calc(var(--sh-w) * 0.036), 60px); }
  .stone-house .sh-part.sh-w3 { bottom: calc(env(safe-area-inset-bottom, 0px) + 11svh); }
  .stone-house .sh-part.sh-w2 { bottom: calc(env(safe-area-inset-bottom, 0px) + 11svh + 100px); }
  .stone-house .sh-part.sh-w1 { bottom: calc(env(safe-area-inset-bottom, 0px) + 11svh + 200px); }
  .stone-house .sh-part.sh-wk { bottom: calc(env(safe-area-inset-bottom, 0px) + 11svh + 300px); }
}
@media (prefers-reduced-motion: reduce) {
  .stone-house .sh-ring { animation: none; }
  .stone-house .sh-cta a, .stone-house .sh-cta svg.sh-arrow, .stone-house .sh-datum svg, .stone-house .sh-request svg, .stone-house .sh-request-word span { transition: none; }
}
`;

const grainTile = () => {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const side = Math.round(96 * dpr);
  const c = document.createElement("canvas");
  c.width = side;
  c.height = side;
  const g = c.getContext("2d");
  if (!g) return null;
  const image = g.createImageData(side, side);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const bright = Math.random() < 0.5;
    const v = bright ? 255 : 0;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = Math.round(Math.random() * (bright ? 16 : 22));
  }
  g.putImageData(image, 0, 0);
  return { url: c.toDataURL("image/png"), size: side / dpr };
};

export function StoneHouseScrollHero({ lang = "en" }: { lang?: Lang }) {
  const c = COPY[lang];
  const calm = useMovimentoReduzido();
  const ringId = useId().replace(/:/g, "");
  const segment = useRef<HTMLDivElement>(null);
  const frameBox = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const exposure = useRef<HTMLDivElement>(null);
  const handover = useRef<HTMLDivElement>(null);
  const grain = useRef<HTMLDivElement>(null);
  const grainAfter = useRef<HTMLDivElement>(null);
  const parts = useRef<Partial<Record<Name, HTMLElement | null>>>({});
  const stairs = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLParagraphElement>(null);
  const words = useRef<(HTMLElement | null)[]>([]);

  const hold = (name: Name) => (el: HTMLElement | null) => {
    parts.current[name] = el;
  };
  const setWord = (i: number, name: Name) => (el: HTMLElement | null) => {
    parts.current[name] = el;
    words.current[i] = el;
  };

  useEffect(() => {
    const tile = grainTile();
    if (!tile) return;
    for (const k of [grain.current, grainAfter.current]) {
      if (!k) continue;
      k.style.backgroundImage = `url(${tile.url})`;
      k.style.backgroundSize = `${tile.size}px ${tile.size}px`;
    }
  }, []);

  useEffect(() => {
    if (calm) return;
    const el = segment.current;
    const image = frameBox.current;
    const v = film.current;
    const dark = exposure.current;
    const fuss = handover.current;
    if (!el || !image || !v || !dark || !fuss) return;
    const narrow = window.matchMedia("(max-width: 767px)");
    const column = window.matchMedia(COLUMN);

    // Acorda o decodificador já (celulares não baixam vídeo que ninguém mandou tocar).
    let kicked = false;
    const wake = () => {
      if (kicked) return;
      v.muted = true;
      v.defaultMuted = true;
      v.setAttribute("muted", "");
      const run = v.play();
      if (!run) return;
      run
        .then(() => {
          kicked = true;
          v.pause();
        })
        .catch(() => {});
    };
    wake();
    window.addEventListener("touchend", wake, { passive: true });
    window.addEventListener("pointerup", wake, { passive: true });

    const last = new Map<HTMLElement, Record<string, string>>();
    const write = (target: HTMLElement, property: string, value: string) => {
      let alt = last.get(target);
      if (!alt) last.set(target, (alt = {}));
      if (alt[property] === value) return;
      alt[property] = value;
      target.style.setProperty(property, value);
    };

    const rows = new Map<Name, HTMLElement[]>();
    for (const name of Object.keys(BEATS) as Name[]) {
      const block = parts.current[name];
      if (block) rows.set(name, [...block.querySelectorAll<HTMLElement>(".sh-zi")]);
    }

    const set = (name: Name, p: number) => {
      const target = parts.current[name];
      if (!target) return;
      let visibility = 0;
      let enter = 0;
      let exit = 0;
      let windowPane: WindowPane | null = null;
      for (const f of BEATS[name] as readonly WindowPane[]) {
        const e = gentle(clamp((p - f.enter[0]) / (f.enter[1] - f.enter[0])));
        const a = f.exit ? gentle(clamp((p - f.exit[0]) / (f.exit[1] - f.exit[0]))) : 0;
        const s = e * (1 - a);
        if (s >= visibility || !windowPane) {
          visibility = s;
          enter = e;
          exit = a;
          windowPane = f;
        }
      }
      const damping = DAMPING[name];
      const opaque = visibility * (damping ? curve(damping, p) : 1);
      const lines = rows.get(name);
      if (lines?.length && windowPane) {
        const f = windowPane;
        lines.forEach((z, j) => {
          const e = gentle(clamp((p - f.enter[0] - j * STAGGER) / (f.enter[1] - f.enter[0])));
          write(z, "transform", `translate3d(0, ${((1 - e) * 108).toFixed(2)}%, 0)`);
        });
        write(target, "opacity", opaque.toFixed(3));
        write(target, "transform", `translate3d(0, ${(-exit * 8).toFixed(2)}px, 0)`);
        write(target, "filter", exit < 0.02 || opaque < 0.002 ? "none" : `blur(${(exit * 1.5).toFixed(2)}px)`);
        return;
      }
      const y = (1 - enter) * 14 - exit * 8;
      const blur = (1 - enter) * 3.5 + exit * 1.5;
      write(target, "opacity", opaque.toFixed(3));
      write(target, "transform", `translate3d(0, ${y.toFixed(2)}px, 0)`);
      write(target, "filter", blur < 0.02 || visibility < 0.002 ? "none" : `blur(${blur.toFixed(2)}px)`);
      if (INTERACTIVE.has(name)) write(target, "visibility", visibility < 0.02 ? "hidden" : "visible");
    };

    let frame = 0;
    let running = false;
    let first = true;
    let actual = 0;
    let lastTime = 0;
    const beat = (current: number) => {
      if (!running) return;
      frame = requestAnimationFrame(beat);
      const dt = lastTime ? Math.min(64, current - lastTime) : 16.7;
      lastTime = current;
      const follow = 1 - Math.pow(1 - 0.12, dt / 16.7);

      const high = image.clientHeight;
      const r = el.getBoundingClientRect();
      const range = Math.max(1, r.height - high);
      const travel = -r.top;
      const goal = clamp(travel / range);
      if (first) {
        actual = goal;
        first = false;
      }
      actual += (goal - actual) * follow;
      if (Math.abs(goal - actual) < 0.0003) actual = goal;
      const p = actual;
      const wide = image.clientWidth;
      const filmWide = Math.max(wide, (high * 16) / 9);
      const filmHigh = Math.max(high, wide * 0.5625);
      const open = stairs.current;
      let openTop = 0;
      let openBottom = 0;
      if (open && p > 0.8) {
        const a = open.getBoundingClientRect();
        const b = image.getBoundingClientRect();
        openTop = a.top - b.top;
        openBottom = a.bottom - b.top;
      }

      const time = Math.min(filmTime(p), HALT);
      const imageTime = Math.min((Math.floor(fileImage(time)) + 0.5) / FRAME_RATE, HALT_FILE);
      if (v.readyState >= 1 && !v.seeking && Math.abs(v.currentTime - imageTime) > 0.04) v.currentTime = imageTime;

      const halt = gentle(clamp((p - 0.96) / 0.04));
      const walk = clamp((travel - range) / high);
      const scale = 1 + 0.02 * halt + 0.005 * walk;
      write(v, "transform", `translate3d(0, ${(-4 * halt).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`);

      const coverage = narrow.matches ? curve(EXPOSURE_NARROW, p) : Math.max(curve(EXPOSURE, p), column.matches ? curve(EXPOSURE_COLUMN, p) : 0);
      write(dark, "opacity", coverage.toFixed(3));
      write(fuss, "opacity", gentle(clamp((travel - (range - high * 0.6)) / (high * 0.6))).toFixed(3));

      for (const name of Object.keys(BEATS) as Name[]) set(name, p);

      const inColumn = column.matches;
      words.current.forEach((w, i) => {
        if (!w) return;
        const dx = inColumn ? 0 : postOffset(time, (i + 1) as 1 | 2 | 3) * filmWide;
        write(w, "translate", inColumn ? "none" : `${dx.toFixed(1)}px 0`);
      });

      const tit = title.current;
      if (open && tit) {
        if (p <= 0.8) {
          write(open, "opacity", "0");
        } else {
          const top = (high - filmHigh) / 2;
          const edge = top + edgeAt(time) * filmHigh;
          const deep = Math.max(0, top + EDGE_AT_START * filmHigh - openTop + 6);
          const rise = gentle(clamp((p - STAIRS[0]) / (STAIRS[1] - STAIRS[0])));
          write(tit, "transform", `translate3d(0, ${(deep * (1 - rise)).toFixed(2)}px, 0)`);
          write(open, "clip-path", edge > openBottom + 40 ? "none" : `inset(-40% -12% ${(openBottom - edge).toFixed(1)}px -12%)`);
          write(open, "opacity", "1");
        }
      }
    };

    const start = () => {
      if (running) return;
      running = true;
      lastTime = 0;
      frame = requestAnimationFrame(beat);
    };
    const pause = () => {
      running = false;
      cancelAnimationFrame(frame);
    };
    const awake = new IntersectionObserver(([entry]) => (entry?.isIntersecting ? start() : pause()), { rootMargin: "35% 0px" });
    awake.observe(el);
    return () => {
      awake.disconnect();
      window.removeEventListener("touchend", wake);
      window.removeEventListener("pointerup", wake);
      pause();
    };
  }, [calm]);

  const jump = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    target.focus({ preventScroll: true });
  };

  const cta = (
    <div className="sh-cta" ref={hold("cta")} style={calm ? undefined : { opacity: 0, visibility: "hidden" }}>
      <a href={`#${ANCHOR_DETAILS}`} aria-label={c.explore} onClick={(e) => jump(e, ANCHOR_DETAILS)}>
        <svg className="sh-ring" viewBox="0 0 100 100" aria-hidden>
          <defs>
            <path id={ringId} d="M 50,50 m -39,0 a 39,39 0 1,1 78,0 a 39,39 0 1,1 -78,0" />
          </defs>
          <text>
            <textPath href={`#${ringId}`} textLength={243} lengthAdjust="spacing">
              {`${c.explore} · ${c.explore} ·`}
            </textPath>
          </text>
        </svg>
        <ArrowDownRight className="sh-arrow" size={22} strokeWidth={1.25} aria-hidden />
      </a>
    </div>
  );

  return (
    <section className={`stone-house${calm ? " sh-calm" : ""}`} aria-label={c.brand}>
      <style>{STILE}</style>

      <div className="sh-segment" ref={segment}>
        <div className="sh-frame" ref={frameBox}>
          {calm ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="sh-film" src={POSTER} alt={c.posterAlt} />
          ) : (
            <video ref={film} className="sh-film" preload="auto" poster={FIRST_IMAGE} muted playsInline disablePictureInPicture aria-label={c.filmLabel}>
              <source src={FILM_MP4} type='video/mp4; codecs="avc1.640032"' />
              <source src={FILM_WEBM} type="video/webm" />
            </video>
          )}
          <div className="sh-exposure" ref={exposure} aria-hidden />
          <div className="sh-handover" ref={handover} aria-hidden />
          <div className="sh-grain" ref={grain} aria-hidden />

          <div className="sh-part sh-brand sh-ink" ref={hold("brand")} style={calm ? undefined : { opacity: 0 }}>
            <span className="sh-brand-name">{c.brand}</span>
          </div>
          <span className="sh-part sh-private sh-ink sh-small" ref={hold("privateNote")} style={calm ? undefined : { opacity: 0 }}>
            {c.private}
          </span>
          <span className="sh-part sh-place sh-ink sh-small" ref={hold("place")} style={calm ? undefined : { opacity: 0 }}>
            {c.place}
          </span>

          {calm ? (
            <div className="sh-part sh-right sh-bottom sh-light" style={{ "--xr": 0.052, "--yb": 0.1 } as CSSProperties}>
              <div className="sh-end">
                <div>
                  <p className="sh-serif sh-end-sentence">
                    {c.one[0]}
                    <br />
                    {c.one[1]}
                  </p>
                </div>
                {cta}
              </div>
            </div>
          ) : (
            <>
              <div className="sh-part sh-one sh-left sh-bottom sh-light" ref={hold("one")} style={{ "--x": 0.052, "--yb": 0.085, opacity: 0 } as CSSProperties}>
                <p>
                  <Rows rows={c.one} />
                </p>
              </div>

              <div className="sh-part sh-left sh-top sh-light" style={{ "--x": 0.62, "--y": 0.25 } as CSSProperties}>
                <span className="sh-small" ref={hold("stoneNumber")} style={{ opacity: 0 }}>
                  <b>01</b> / {c.material}
                </span>
                <p className="sh-sentence" ref={hold("stoneSentence")} style={{ opacity: 0 }}>
                  <Rows rows={c.stone} />
                </p>
                <span className="sh-small sh-note" ref={hold("stoneNote")} style={{ opacity: 0, marginTop: 18 }}>
                  {c.stoneNote}
                </span>
              </div>

              <div className="sh-part sh-left sh-top sh-light sh-achse" ref={hold("shadow")} style={{ "--x": 0.507, "--y": 0.042, opacity: 0 } as CSSProperties}>
                <span className="sh-small">
                  <b>02</b> / {c.shade}
                </span>
              </div>

              <div className="sh-part sh-left sh-top sh-ink sh-row sh-wk" ref={hold("wordHead")} style={{ "--x": 0.04, "--y": 0.165, opacity: 0 } as CSSProperties}>
                <span className="sh-small">
                  <b>03</b> / {c.elements}
                </span>
              </div>
              {(["wordStone", "wordShadow", "wordAir"] as const).map((name, i) => (
                <div
                  key={name}
                  className={`sh-part sh-word sh-left sh-frei sh-top sh-ink sh-row sh-w${i + 1}`}
                  ref={setWord(i, name)}
                  style={{ "--x": [0.25, 0.525, 0.794][i], "--y": 0.165, opacity: 0 } as CSSProperties}
                >
                  <strong>
                    <Rows rows={[c.words[i][0]]} />
                  </strong>
                  <span className="sh-small">{c.words[i][1]}</span>
                </div>
              ))}

              <div className="sh-part sh-left sh-bottom sh-light" ref={hold("light")} style={{ "--x": 0.052, "--yb": 0.06, opacity: 0 } as CSSProperties}>
                <span className="sh-small">
                  <b>04</b> / {c.light}
                </span>
                <p className="sh-serif sh-light-sentence">
                  <Rows rows={c.lightLine} />
                </p>
              </div>

              <div className="sh-part sh-right sh-bottom sh-light" style={{ "--xr": 0.052, "--yb": 0.1 } as CSSProperties}>
                <div className="sh-end">
                  <div>
                    <span className="sh-small" ref={hold("endPlace")} style={{ opacity: 0 }}>
                      {c.placeShort}
                    </span>
                    <div className="sh-stairs" ref={stairs}>
                      <p className="sh-serif sh-end-sentence" ref={title}>
                        {c.end[0]}
                        <br />
                        {c.end[1]}
                      </p>
                    </div>
                    <p className="sh-end-text" ref={hold("endText")} style={{ opacity: 0 }}>
                      {c.endText}
                    </p>
                  </div>
                  {cta}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="sh-after">
        <div className="sh-grain" ref={grainAfter} aria-hidden />
        <motion.div className="sh-next" id={ANCHOR_DETAILS} tabIndex={-1} variants={SEQUENCE} initial={calm ? false : "exit"} whileInView="shown" viewport={{ once: true, margin: "0px 0px -12% 0px" }}>
          <div className="sh-next-head">
            <motion.span className="sh-small" variants={PIECE}>
              {c.house}
            </motion.span>
            <motion.h2 className="sh-next-sentence" variants={SEQUENCE}>
              {c.houseLine.map((z) => (
                <span className="sh-z" key={z}>
                  <motion.span className="sh-zi" variants={ROW}>
                    {z}
                  </motion.span>
                </span>
              ))}
            </motion.h2>
            <motion.p className="sh-next-text" variants={PIECE}>
              {c.houseText}
            </motion.p>
          </div>
          <motion.dl className="sh-data" variants={SEQUENCE}>
            {c.data.map(([titleText, value], i) => {
              const Icon = DATA_ICONS[i];
              return (
                <motion.div className="sh-datum" key={titleText} variants={PIECE}>
                  <Icon size={22} strokeWidth={1.3} aria-hidden />
                  <dt className="sh-small">{titleText}</dt>
                  <dd>{value}</dd>
                </motion.div>
              );
            })}
          </motion.dl>
        </motion.div>

        {calm ? <Stills c={c} /> : <Residence c={c} />}
      </div>
    </section>
  );
}

export default StoneHouseScrollHero;
