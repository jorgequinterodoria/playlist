"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled root error:", { message: error.message, digest: error.digest });
  }, [error]);

  return (
    <html lang="es">
      <body style={{ margin: 0, background: "#f5f5f1", color: "#20212b", fontFamily: "Arial, Helvetica, sans-serif" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
          <div style={{ maxWidth: 360 }}>
            <h1 style={{ margin: 0, fontSize: 24 }}>RequestLive no pudo cargar</h1>
            <p style={{ margin: "10px 0 22px", fontSize: 14, lineHeight: 1.6, color: "#5f5f68" }}>
              Ocurrió un error inesperado. Recarga la página para continuar.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{
                border: 0,
                borderRadius: 12,
                background: "#705bc8",
                color: "#ffffff",
                padding: "11px 16px",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Reintentar
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
