"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, LoaderCircle, LockKeyhole, LogIn, Radio, ShieldCheck, Sparkles } from "lucide-react";
import { Brand } from "@/components/brand";
import { DjProfileEditor } from "@/components/dj-profile-editor";
import type { DjProfile, EventRecord } from "@/lib/types";

export type OnboardingScreen = "events" | "create" | "profile" | "access";

export type CreateEventInput = {
  name: string;
  slug: string;
  startsAt: string;
  pin: string;
  requestLimit: string;
  approvalMode: boolean;
};

type OnboardingProps = {
  userEmail: string;
  isSuperAdmin?: boolean;
  events: EventRecord[];
  profile: DjProfile;
  screen: OnboardingScreen;
  error: string;
  creating: boolean;
  savingProfile: boolean;
  profileSaved: boolean;
  onScreenChange: (screen: OnboardingScreen) => void;
  onProfileChange: (profile: DjProfile) => void;
  onSaveProfile: () => void;
  onCreateEvent: (input: CreateEventInput) => Promise<void>;
  onOpenEvent: (slug: string, key: string) => void;
  onSignOutAccount: () => void;
};

const TABS: Array<{ screen: OnboardingScreen; label: string }> = [
  { screen: "events", label: "Mis eventos" },
  { screen: "create", label: "Crear evento" },
  { screen: "profile", label: "Perfil" },
  { screen: "access", label: "Con llave" },
];

export function Onboarding({
  userEmail,
  isSuperAdmin = false,
  events,
  profile,
  screen,
  error,
  creating,
  savingProfile,
  profileSaved,
  onScreenChange,
  onProfileChange,
  onSaveProfile,
  onCreateEvent,
  onOpenEvent,
  onSignOutAccount,
}: OnboardingProps) {
  return (
    <main className="min-h-screen bg-cloud px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <nav className="flex items-center justify-between">
          <Link href="/"><Brand /></Link>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-muted sm:inline">{userEmail}</span>
            {isSuperAdmin && (
              <Link href="/admin" className="button-subtle px-2.5 sm:px-4" title="Abrir panel de superadmin" aria-label="Abrir panel de superadmin">
                <ShieldCheck size={14} aria-hidden="true" /><span className="hidden sm:inline">Superadmin</span>
              </Link>
            )}
            <button type="button" onClick={onSignOutAccount} className="button-quiet"><LockKeyhole size={15} aria-hidden="true" /> Cerrar sesión</button>
          </div>
        </nav>
        <div className="mx-auto mt-10 grid max-w-4xl gap-6 md:grid-cols-[1.05fr_.95fr] md:items-center md:gap-12">
          <section>
            <span className="inline-flex items-center gap-2 rounded-full bg-lime/50 px-3 py-1.5 text-xs font-medium text-ink"><Radio size={14} /> Tu evento, tu ritmo</span>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl">Que la próxima canción sea <span className="text-violet">de todos.</span></h1>
            <p className="mt-4 max-w-md text-sm leading-6 text-muted">Crea una página para tu evento y deja que tus invitados envíen canciones desde cualquier teléfono.</p>
            <div className="mt-7 flex flex-wrap gap-4 text-xs text-muted">
              <span className="flex items-center gap-2"><ShieldCheck size={16} className="text-violet" /> Tus controles son privados</span>
              <span className="flex items-center gap-2"><Sparkles size={16} className="text-violet" /> Cola en tiempo real</span>
            </div>
          </section>
          <section className="rounded-3xl border border-line bg-white p-5 shadow-card sm:p-7">
            <div className="mb-5 flex gap-2 rounded-xl bg-cloud p-1">
              {TABS.map((tab) => (
                <button
                  key={tab.screen}
                  type="button"
                  aria-pressed={screen === tab.screen}
                  onClick={() => onScreenChange(tab.screen)}
                  className={`flex-1 rounded-lg px-2 py-2 text-xs font-medium sm:text-sm ${screen === tab.screen ? "bg-white text-ink shadow-sm" : "text-muted"}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {error && <p role="alert" aria-live="assertive" className="mb-4 rounded-xl bg-[#fff3f1] px-3 py-2 text-xs text-[#a14337]">{error}</p>}
            {screen === "events" ? (
              <EventsScreen events={events} onOpenEvent={onOpenEvent} onCreate={() => onScreenChange("create")} />
            ) : screen === "create" ? (
              <CreateEventForm creating={creating} onCreateEvent={onCreateEvent} />
            ) : screen === "profile" ? (
              <DjProfileEditor
                profile={profile}
                saving={savingProfile}
                saved={profileSaved}
                onChange={onProfileChange}
                onSave={onSaveProfile}
              />
            ) : (
              <AccessWithKeyForm onOpenEvent={onOpenEvent} />
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function EventsScreen({
  events,
  onOpenEvent,
  onCreate,
}: {
  events: EventRecord[];
  onOpenEvent: (slug: string, key: string) => void;
  onCreate: () => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-lg font-semibold">Tus eventos</p>
          <p className="mt-1 text-xs text-muted">Solo tú puedes administrar los eventos de esta cuenta.</p>
        </div>
        <button type="button" onClick={onCreate} className="button-primary shrink-0"><Sparkles size={14} /> Crear</button>
      </div>
      {events.length ? (
        <div className="mt-4 space-y-2">
          {events.map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => onOpenEvent(item.slug, "")}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-3 text-left transition hover:border-violet/40 hover:bg-violet/[.03]"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{item.name}</span>
                <span className="mt-1 block truncate text-xs text-muted">/e/{item.slug}</span>
              </span>
              <ArrowUpRight size={16} className="shrink-0 text-violet" aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-xl bg-cloud px-4 py-6 text-center">
          <p className="text-sm font-medium">Aún no tienes eventos</p>
          <p className="mt-1 text-xs text-muted">Crea uno y quedará guardado en tu cuenta.</p>
        </div>
      )}
    </div>
  );
}

function CreateEventForm({
  creating,
  onCreateEvent,
}: {
  creating: boolean;
  onCreateEvent: (input: CreateEventInput) => Promise<void>;
}) {
  const [form, setForm] = useState({
    name: "",
    slug: "",
    startsAt: "",
    pin: "",
    requestLimit: "3",
    approvalMode: true,
  });

  return (
    <form onSubmit={(event) => { event.preventDefault(); void onCreateEvent(form); }} className="space-y-3.5">
      <label className="field-label block">Nombre del evento *
        <input required minLength={2} maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Ej. Boda de Ana y Luis" className="input-field mt-1.5" />
      </label>
      <label className="field-label block">Enlace corto <span className="font-normal text-muted">(opcional)</span>
        <span className="mt-1.5 flex overflow-hidden rounded-xl border border-line focus-within:border-violet">
          <span className="flex items-center border-r border-line bg-cloud px-3 text-xs text-muted">/e/</span>
          <input maxLength={54} value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} placeholder="boda-ana-luis" className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm outline-none" />
        </span>
      </label>
      <label className="field-label block">Fecha y hora <span className="font-normal text-muted">(opcional)</span>
        <input type="datetime-local" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} className="input-field mt-1.5" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="field-label">Límite/persona
          <select value={form.requestLimit} onChange={(event) => setForm({ ...form, requestLimit: event.target.value })} className="input-field mt-1.5">
            {[1, 2, 3, 5, 10, 20].map((value) => <option key={value} value={value}>{value} canciones</option>)}
          </select>
        </label>
        <label className="field-label">PIN opcional
          <input minLength={4} maxLength={12} value={form.pin} onChange={(event) => setForm({ ...form, pin: event.target.value })} placeholder="Sin PIN" className="input-field mt-1.5" />
        </label>
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-cloud px-3.5 py-3">
        <input type="checkbox" checked={form.approvalMode} onChange={(event) => setForm({ ...form, approvalMode: event.target.checked })} className="mt-0.5 accent-[#6c59c5]" />
        <span>
          <span className="block text-xs font-semibold">Aprobar pedidos manualmente</span>
          <span className="mt-0.5 block text-[11px] leading-4 text-muted">Si lo desactivas, entran directo a la cola.</span>
        </span>
      </label>
      <button disabled={creating} className="button-primary w-full py-3">
        {creating ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />} {creating ? "Creando..." : "Crear mi evento"}
      </button>
      <p className="text-center text-[10px] text-muted">El evento quedará asociado a tu cuenta. También recibirás una llave de acceso alternativa.</p>
    </form>
  );
}

function AccessWithKeyForm({ onOpenEvent }: { onOpenEvent: (slug: string, key: string) => void }) {
  const [slug, setSlug] = useState("");
  const [key, setKey] = useState("");

  return (
    <form onSubmit={(event) => { event.preventDefault(); onOpenEvent(slug.trim(), key.trim()); }} className="space-y-3.5">
      <div>
        <p className="text-lg font-semibold">Recupera tu panel</p>
        <p className="mt-1 text-xs text-muted">Usa el enlace y la llave privada que se mostraron al crear el evento.</p>
      </div>
      <label className="field-label block">Enlace corto
        <input required value={slug} onChange={(event) => setSlug(event.target.value)} placeholder="boda-ana-luis" className="input-field mt-1.5" />
      </label>
      <label className="field-label block">Llave de anfitrión
        <input required value={key} onChange={(event) => setKey(event.target.value)} type="password" autoComplete="off" placeholder="Pega tu llave privada" className="input-field mt-1.5" />
      </label>
      <button className="button-primary w-full py-3"><LogIn size={16} /> Abrir mi evento</button>
    </form>
  );
}
