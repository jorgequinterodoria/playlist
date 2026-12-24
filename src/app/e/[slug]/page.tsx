import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuestExperience } from "@/components/guest/guest-experience";
import { loadEventBySlug, loadEventRequests, toPublicEvent } from "@/lib/server/event-data";
import { logServerError } from "@/lib/server/logger";

type EventPageProps = { params: Promise<{ slug: string }> };

function isPrerenderAbort(error: unknown) {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message: unknown }).message)
        : "";
  return message.includes("During prerendering, fetch() rejects when the prerender is complete");
}

export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = await loadEventBySlug(slug, { publicOnly: true }).catch((error: unknown) => {
    // Next aborts in-flight prerender fetches once the static shell is complete;
    // React handles that signal and resolves metadata during the streaming render.
    if (isPrerenderAbort(error)) throw error;
    logServerError("events.metadata", "Could not load event metadata", error, { slug });
    return null;
  });
  if (!event) {
    return {
      title: "Evento no encontrado | RequestLive",
      robots: { index: false, follow: false },
    };
  }
  const description = `Pide y vota por las canciones de ${event.name}. Entra con el QR del evento, sin descargar apps.`;
  const path = `/e/${event.slug}`;
  return {
    title: `${event.name} | RequestLive`,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${event.name} | RequestLive`,
      description,
      type: "website",
      url: path,
      siteName: "RequestLive",
    },
    twitter: {
      card: "summary_large_image",
      title: `${event.name} | RequestLive`,
      description,
    },
  };
}

export default function EventPage({ params }: EventPageProps) {
  return (
    <Suspense fallback={<EventLoading />}>
      <EventPageContent params={params} />
    </Suspense>
  );
}

async function EventPageContent({ params }: EventPageProps) {
  const { slug } = await params;
  const event = await loadEventBySlug(slug, { publicOnly: true });
  if (!event) notFound();

  const loaded = await loadEventRequests(event.id, { includePending: false });
  return (
    <GuestExperience
      key={event.id}
      slug={event.slug}
      initialEvent={toPublicEvent(event)}
      initialRequests={loaded.requests}
    />
  );
}

function EventLoading() {
  return (
    <main className="grid min-h-screen place-items-center bg-cloud" role="status" aria-label="Cargando evento">
      <div className="flex flex-col items-center gap-3 text-sm text-muted">
        <span className="size-7 animate-spin rounded-full border-2 border-line border-t-violet" aria-hidden="true" />
        Cargando evento…
      </div>
    </main>
  );
}
