import type { Config } from "tailwindcss";

/**
 * Cores em variáveis CSS (app/globals.css): o mesmo código serve ao tema escuro e ao claro.
 * Versão natalina: vermelho cereja, verde pinheiro e dourado. `ink` é a cor de contraste (branco no escuro, pinheiro no claro),
 * usada nas transparências de bordas e fundos (ex.: border-ink/10).
 */
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Magic UI (páginas de segmento): os @keyframes ficam em app/globals.css.
      animation: {
        marquee: "marquee var(--duration) infinite linear",
        "marquee-vertical": "marquee-vertical var(--duration) linear infinite",
        shine: "shine var(--duration) infinite linear",
      },
      colors: {
        // Versão natalina: os "blue-*" usados nos componentes viram vinho, vermelho e dourado.
        blue: { 50: "#fdf4ee", 100: "#fbe9dd", 200: "#f5d7b5", 300: "#f1c27b", 400: "#d9a441", 500: "#c01f35", 600: "#b01a30", 700: "#8f1226", 800: "#6f0f1f", 900: "#14513f", 950: "#08241c" },
        bg: v("bg"),
        surface: v("surface"),
        "surface-2": v("surface-2"),
        elevated: v("elevated"),
        primary: v("primary"),
        secondary: v("secondary"),
        accent: v("accent"),
        sky: v("sky"),
        navy: v("navy"),
        success: v("success"),
        text: v("text"),
        muted: v("muted"),
        ink: v("ink"),
        line: "rgb(var(--ink) / 0.09)",
        "line-strong": "rgb(var(--ink) / 0.16)",
        // Nomes do shadcn usados pelos componentes do 21st.dev (globo de exemplos), ligados à mesma paleta azul.
        background: v("bg"),
        foreground: v("text"),
        "muted-foreground": v("muted"),
        card: v("surface"),
        "card-foreground": v("text"),
        border: "rgb(var(--ink) / 0.12)",
        ring: v("primary"),
        "chart-1": "#c01f35",
        "chart-2": "#d23a48",
        "chart-3": "#e3a93f",
        "chart-4": "#e3a93f",
        "chart-5": "#d23a48",
      },
      // Como letra, o azul da marca clareia no escuro e o azul-céu escurece no claro (contraste de leitura). Fundos e bordas não mudam.
      textColor: {
        primary: v("primary-texto"),
        sky: v("sky-texto"),
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        destaque: ["var(--font-destaque)", "Georgia", "serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      backgroundImage: {
        "aura-gradient": "linear-gradient(135deg,#8f1226 0%,#b81c33 50%,#cf3b45 100%)",
        "aura-soft": "linear-gradient(135deg,rgb(var(--primary) / .16) 0%,rgb(var(--accent) / .10) 60%,rgb(var(--sky) / .06) 100%)",
      },
      boxShadow: {
        glow: "0 0 0 1px rgb(var(--primary) / .28), 0 12px 40px -12px rgb(var(--primary) / .5)",
        elev: "0 24px 60px -24px rgb(var(--shadow) / .55), 0 0 0 1px rgb(var(--ink) / .06)",
        field: "0 20px 60px -30px rgb(var(--shadow) / .6)",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.25rem",
        "4xl": "1.75rem",
      },
      maxWidth: {
        content: "1160px",
        chat: "760px",
      },
      letterSpacing: {
        tightest: "-0.035em",
      },
    },
  },
  plugins: [],
} satisfies Config;
