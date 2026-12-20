import { Suspense } from "react";
import { GuestExperience } from "@/components/guest-experience";

export default function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-cloud text-sm text-muted">Cargando evento…</main>}>
      <EventPageContent params={params} />
    </Suspense>
  );
}

async function EventPageContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <GuestExperience slug={slug} />;
}
