import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TvScreen } from "@/components/tv/tv-screen";
import { loadEventBySlug, loadEventRequests, toPublicEvent } from "@/lib/server/event-data";

type TvPageProps = { params: Promise<{ slug: string }> };

export const metadata: Metadata = {
  title: "Modo TV | RequestLive",
  robots: { index: false, follow: false },
};

export default function TvPage({ params }: TvPageProps) {
  return (
    <Suspense fallback={<TvLoading />}>
      <TvPageContent params={params} />
    </Suspense>
  );
}

async function TvPageContent({ params }: TvPageProps) {
  const { slug } = await params;
  const event = await loadEventBySlug(slug, { publicOnly: true });
  if (!event) notFound();

  const loaded = await loadEventRequests(event.id, { includePending: false });
  return (
    <TvScreen
      key={event.id}
      slug={event.slug}
      initialEvent={toPublicEvent(event)}
      initialRequests={loaded.requests}
    />
  );
}

function TvLoading() {
  return (
    <main className="grid min-h-screen place-items-center bg-ink text-white" role="status" aria-label="Cargando modo TV">
      <div className="flex flex-col items-center gap-3 text-sm text-white/70">
        <span className="size-7 animate-spin rounded-full border-2 border-white/20 border-t-lime" aria-hidden="true" />
        Preparando la pantalla…
      </div>
    </main>
  );
}
