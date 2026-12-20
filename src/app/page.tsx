import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, CirclePlay, Radio, Sparkles } from "lucide-react";
import { Brand } from "@/components/brand";

export default function Home() {
  return (
    <main className="landing-grid min-h-screen overflow-hidden">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <Brand />
        <Link href="/dashboard" className="button-dark">Abrir panel <ArrowUpRight size={16} /></Link>
      </nav>
      <section className="mx-auto grid max-w-7xl items-center gap-16 px-6 pb-20 pt-10 md:grid-cols-[1.05fr_.95fr] md:pb-28 md:pt-20 lg:px-10">
        <div className="relative z-10">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-line bg-white/80 px-3 py-1.5 text-xs font-medium text-muted shadow-sm">
            <span className="live-dot" /> La banda elige la siguiente
          </div>
          <h1 className="max-w-3xl text-5xl font-semibold leading-[1.04] tracking-[-.055em] text-ink sm:text-6xl lg:text-[4.5rem]">
            La música de tu evento, <span className="text-violet">en sus manos.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-muted">
            Un QR, las canciones que todos quieren y una cola que se actualiza al instante. Sin apps, sin gritos al DJ.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link href="/dashboard" className="button-primary px-6 py-3.5 text-sm">Crear mi evento <ArrowUpRight size={17} /></Link>
            <a href="#como-funciona" className="button-quiet px-5 py-3.5 text-sm">Cómo funciona <ArrowDownRight size={16} /></a>
          </div>
          <div className="mt-12 flex items-center gap-4 text-sm text-muted">
            <span className="flex -space-x-2">
              <span className="avatar-dot bg-[#ffc9ad]">M</span><span className="avatar-dot bg-[#c4c0ff]">J</span><span className="avatar-dot bg-[#d7e99e]">L</span>
            </span>
            <span>Hecho para bodas, fiestas y noches memorables.</span>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-[470px]">
          <div className="absolute -left-12 top-16 size-40 rounded-full bg-lime/60 blur-3xl" />
          <div className="absolute -right-10 bottom-5 size-48 rounded-full bg-violet/20 blur-3xl" />
          <div className="relative overflow-hidden rounded-[2rem] border border-white/70 bg-white p-5 shadow-phone sm:p-7">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div><p className="text-xs text-muted">VIERNES · 21:42</p><p className="mt-1 font-semibold">La boda de Sofía & Dani</p></div>
              <span className="grid size-10 place-items-center rounded-full bg-lime/50"><Radio size={19} /></span>
            </div>
            <div className="my-5 flex items-center gap-3 rounded-2xl bg-ink px-4 py-4 text-white">
              <span className="grid size-10 place-items-center rounded-xl bg-white/10 text-lime"><CirclePlay size={22} /></span>
              <div className="min-w-0 flex-1"><p className="text-[10px] uppercase tracking-[.14em] text-white/55">Ahora suena</p><p className="mt-0.5 truncate text-sm font-medium">September · Earth, Wind & Fire</p></div>
              <span className="live-dot" />
            </div>
            <div className="flex items-center justify-between"><p className="font-semibold">La cola</p><span className="rounded-full bg-cloud px-2.5 py-1 text-[11px] text-muted">14 pedidos</span></div>
            <div className="mt-3 space-y-2.5">
              {[["01", "Dancing Queen", "ABBA", "12"], ["02", "I Wanna Dance with Somebody", "Whitney Houston", "8"], ["03", "La vida es un carnaval", "Celia Cruz", "6"]].map(([n, song, artist, votes]) => (
                <div key={n} className="flex items-center gap-3 rounded-2xl border border-line/80 px-3 py-3">
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl text-xs font-semibold ${n === "01" ? "bg-[#f6dcb5]" : n === "02" ? "bg-[#d6d3ff]" : "bg-[#ddefb7]"}`}>{n}</span>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{song}</p><p className="truncate text-xs text-muted">{artist}</p></div>
                  <span className="text-xs font-medium text-violet">↑ {votes}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between rounded-2xl bg-[#f6f5f0] p-3">
              <div className="flex items-center gap-2 text-xs text-muted"><Sparkles size={15} className="text-violet" /> Votación en vivo</div>
              <span className="flex items-center gap-1 text-[11px] text-ink"><span className="live-dot" /> 38 conectados</span>
            </div>
          </div>
          <div className="absolute -bottom-5 -left-7 hidden rounded-2xl border border-line bg-white px-4 py-3 shadow-card sm:flex sm:items-center sm:gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-violet/10 text-violet"><Sparkles size={17} /></span>
            <span><span className="block text-xs font-semibold">+3 votos</span><span className="text-[10px] text-muted">hace un momento</span></span>
          </div>
        </div>
      </section>
      <section id="como-funciona" className="border-t border-line bg-white/50 px-6 py-16 lg:px-10">
        <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-3">
          {[["01", "Crea tu evento", "Ponle nombre, decide si quieres aprobar los pedidos y comparte el QR."], ["02", "Todos piden", "Tus invitados buscan canciones y votan por lo que quieren escuchar."], ["03", "Sigue el ritmo", "La cola aparece en vivo en tu panel. Tú tienes el control del ambiente."]].map(([number, title, copy]) => (
            <article key={number} className="flex gap-4"><span className="font-mono text-sm text-violet">{number}</span><div><h2 className="font-semibold">{title}</h2><p className="mt-2 max-w-xs text-sm leading-6 text-muted">{copy}</p></div></article>
          ))}
        </div>
      </section>
      <footer className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 text-xs text-muted lg:px-10"><Brand /><span>Una buena noche empieza con una buena canción.</span></footer>
    </main>
  );
}
