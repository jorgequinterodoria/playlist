import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { Dashboard } from "@/components/dashboard";
import { Brand } from "@/components/brand";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <AuthenticatedDashboard />
    </Suspense>
  );
}

async function AuthenticatedDashboard() {
  await io();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return <Dashboard userEmail={user.email ?? ""} />;
}

function DashboardFallback() {
  return (
    <main className="min-h-screen bg-cloud px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <nav className="flex items-center justify-between">
          <Link href="/"><Brand /></Link>
          <span className="text-xs text-muted">Panel del DJ</span>
        </nav>
        <div className="mx-auto mt-10 grid max-w-4xl gap-6 md:grid-cols-[1.05fr_.95fr] md:items-center md:gap-12">
          <section>
            <span className="inline-flex items-center gap-2 rounded-full bg-lime/50 px-3 py-1.5 text-xs font-medium text-ink">Tu evento, tu ritmo</span>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl">Tu cabina de DJ, <span className="text-violet">lista para sonar.</span></h1>
            <p className="mt-4 max-w-md text-sm leading-6 text-muted">Estamos cargando tu cuenta y tus eventos.</p>
          </section>
          <section aria-label="Cargando el panel" className="rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
            <div className="h-5 w-36 animate-pulse rounded bg-cloud" />
            <div className="mt-5 h-11 animate-pulse rounded-xl bg-cloud" />
            <div className="mt-3 h-11 animate-pulse rounded-xl bg-cloud" />
            <p className="mt-5 text-center text-xs text-muted">Cargando tus eventos...</p>
          </section>
        </div>
      </div>
    </main>
  );
}
