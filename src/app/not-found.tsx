import Link from "next/link";
import { CircleHelp } from "lucide-react";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-cloud px-6 text-center">
      <div className="max-w-sm">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-white text-violet shadow-card">
          <CircleHelp size={24} aria-hidden="true" />
        </span>
        <p className="eyebrow mt-5">ERROR 404</p>
        <h1 className="mt-2 text-2xl font-semibold">No encontramos esta página</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          El evento no existe, es privado o el enlace cambió. Revisa el QR o pide el enlace correcto al anfitrión.
        </p>
        <Link href="/" className="button-primary mt-6">Volver al inicio</Link>
      </div>
    </main>
  );
}
