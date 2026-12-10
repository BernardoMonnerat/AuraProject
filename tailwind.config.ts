import type { Config } from "tailwindcss";

/**
 * Cores em variáveis CSS (app/globals.css): o mesmo código serve ao tema escuro e ao claro.
 * Paleta só em tons de azul. `ink` é a cor de contraste (branco no escuro, azul-marinho no claro),
 * usada nas transparências de bordas e fundos (ex.: border-ink/10).
 */
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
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
        "chart-1": "#2563EB",
        "chart-2": "#38BDF8",
        "chart-3": "#1D4ED8",
        "chart-4": "#60A5FA",
        "chart-5": "#0EA5E9",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      backgroundImage: {
        "aura-gradient": "linear-gradient(135deg,#1E40AF 0%,#2563EB 45%,#38BDF8 100%)",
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
