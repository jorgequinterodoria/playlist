import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { Brand } from "@/components/brand";
import { isSuperAdminEmail } from "@/lib/admin";
import { getAuthenticatedUser } from "@/lib/server/event-access";
import { loadAdminOverview } from "@/lib/server/admin-data";
import { logServerError } from "@/lib/server/logger";

export const metadata: Metadata = {
  title: "Superadmin | RequestLive",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminFallback />}>
      <AuthenticatedAdmin />
    </Suspense>
  );
}

async function AuthenticatedAdmin() {
  await io();
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (!isSuperAdminEmail(user.email)) redirect("/dashboard");

  let data: Awaited<ReturnType<typeof loadAdminOverview>>;
  try {
    data = await loadAdminOverview();
  } catch (error) {
    logServerError("admin.load", "Could not load superadmin overview", error, { userId: user.id });
    throw error;
  }

  return <AdminDashboard adminEmail={user.email ?? ""} data={data} />;
}

function AdminFallback() {
  return (
    <main className="min-h-screen bg-cloud px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-[1440px]">
        <nav className="flex items-center justify-between">
          <Link href="/"><Brand /></Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-lime">
            <ShieldCheck size={12} aria-hidden="true" /> Superadmin
          </span>
        </nav>
        <div className="mt-10 rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
          <p className="eyebrow">CONTROL TOTAL</p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">Panel de superadmin</h1>
          <p className="mt-2 text-sm text-muted">Cargando usuarios, eventos, listas y actividad...</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-2xl bg-cloud" />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
