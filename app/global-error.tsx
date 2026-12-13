"use client";

/**
 * Last-resort boundary (used when the root layout itself fails).
 * It renders its own <html>, so styles are inline: globals.css is not available here.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#060716",
          color: "#F8FAFC",
          fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          textAlign: "center",
          padding: "24px",
        }}
      >
        <div>
          <div
            aria-hidden="true"
            style={{
              width: 44,
              height: 44,
              margin: "0 auto",
              borderRadius: "50%",
              background: "conic-gradient(#3B5BFF, #8B5CF6, #D946EF, #22D3EE, #3B5BFF)",
              WebkitMask: "radial-gradient(circle, transparent 55%, #000 57%)",
              mask: "radial-gradient(circle, transparent 55%, #000 57%)",
            }}
          />
          <h1 style={{ fontSize: 22, fontWeight: 600, margin: "24px 0 8px", letterSpacing: "-0.02em" }}>Something went wrong</h1>
          <p style={{ color: "#94A3B8", fontSize: 14, maxWidth: 360, margin: "0 auto" }}>
            Aura hit an unexpected error.{error?.digest ? ` Reference: ${error.digest}.` : ""}
          </p>
          <button
            onClick={reset}
            style={{
              marginTop: 24,
              height: 44,
              padding: "0 20px",
              borderRadius: 12,
              border: 0,
              color: "#fff",
              fontWeight: 500,
              cursor: "pointer",
              background: "linear-gradient(135deg, #2F5BFF 0%, #6D5BFF 50%, #C044F0 100%)",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
