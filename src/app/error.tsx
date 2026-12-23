"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CircleAlert, RotateCcw } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled UI error:", { message: error.message, digest: error.digest });
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center bg-cloud px-6 text-center">
      <div className="max-w-sm">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-white text-violet shadow-card">
          <CircleAlert size={24} aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-semibold">Algo salió mal</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          No pudimos cargar esta pantalla. Inténtalo de nuevo o vuelve al inicio.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={reset} className="button-primary">
            <RotateCcw size={15} aria-hidden="true" /> Reintentar
          </button>
          <Link href="/" className="button-subtle">Volver al inicio</Link>
        </div>
      </div>
    </main>
  );
}
