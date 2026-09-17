import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#070B14",
        surface: "#0F172A",
        "surface-2": "#111A2E",
        elevated: "#0B1222",
        primary: "#4F7CFF",
        secondary: "#8B5CF6",
        accent: "#A855F7",
        success: "#22C55E",
        text: "#F8FAFC",
        muted: "#94A3B8",
        line: "rgba(255,255,255,0.08)",
        "line-strong": "rgba(255,255,255,0.14)",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      backgroundImage: {
        "aura-gradient": "linear-gradient(135deg,#4F7CFF 0%,#8B5CF6 50%,#A855F7 100%)",
        "aura-soft": "linear-gradient(135deg,rgba(79,124,255,.16) 0%,rgba(139,92,246,.12) 60%,rgba(168,85,247,.08) 100%)",
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(79,124,255,.25), 0 12px 40px -12px rgba(139,92,246,.45)",
        elev: "0 24px 60px -24px rgba(0,0,0,.7), 0 0 0 1px rgba(255,255,255,.06)",
        field: "0 20px 60px -30px rgba(0,0,0,.8)",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.25rem",
        "4xl": "1.75rem",
      },
      maxWidth: {
        content: "1120px",
        chat: "760px",
      },
      letterSpacing: {
        tightest: "-0.035em",
      },
    },
  },
  plugins: [],
} satisfies Config;
