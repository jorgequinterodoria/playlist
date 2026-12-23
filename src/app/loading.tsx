export default function Loading() {
  return (
    <main className="grid min-h-screen place-items-center bg-cloud" role="status" aria-label="Cargando">
      <div className="flex flex-col items-center gap-3 text-sm text-muted">
        <span className="size-7 animate-spin rounded-full border-2 border-line border-t-violet" aria-hidden="true" />
        Cargando…
      </div>
    </main>
  );
}
