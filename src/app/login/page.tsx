"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LoaderCircle, LogIn, Radio, UserPlus } from "lucide-react";
import { Brand } from "@/components/brand";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const supabase = getSupabaseBrowserClient();
      if (mode === "signup") {
        const response = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), password }),
        });
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) throw new Error(payload.error ?? "No se pudo crear la cuenta.");
      }

      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) throw new Error(authError.message);
      router.replace("/dashboard");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo completar el acceso.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-cloud px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <nav className="flex items-center justify-between">
          <Link href="/"><Brand /></Link>
          <Link href="/" className="button-quiet"><ArrowLeft size={16} /> Inicio</Link>
        </nav>
        <div className="mx-auto mt-12 max-w-md">
          <section className="rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
            <span className="grid size-11 place-items-center rounded-2xl bg-violet/10 text-violet"><Radio size={21} /></span>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">{mode === "login" ? "Bienvenido de vuelta" : "Crea tu cuenta de DJ"}</h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              {mode === "login" ? "Inicia sesión para administrar tus eventos." : "Regístrate para crear y guardar tus eventos."}
            </p>
            <div className="mt-6 flex gap-2 rounded-xl bg-cloud p-1">
              <button type="button" onClick={() => { setMode("login"); setError(""); }} className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${mode === "login" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Iniciar sesión</button>
              <button type="button" onClick={() => { setMode("signup"); setError(""); }} className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${mode === "signup" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Crear cuenta</button>
            </div>
            <form onSubmit={submit} className="mt-5 space-y-4">
              <label className="field-label block">Correo electrónico
                <input required type="email" maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="tu@correo.com" className="input-field mt-1.5" />
              </label>
              <label className="field-label block">Contraseña
                <input required minLength={8} maxLength={mode === "signup" ? 128 : undefined} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Al menos 8 caracteres" className="input-field mt-1.5" />
              </label>
              {error && <p role="alert" className="rounded-xl bg-[#fff3f1] px-3 py-2 text-xs text-[#a14337]">{error}</p>}
              <button disabled={submitting} className="button-primary w-full py-3">
                {submitting ? <LoaderCircle size={16} className="animate-spin" /> : mode === "login" ? <LogIn size={16} /> : <UserPlus size={16} />}
                {submitting ? "Un momento..." : mode === "login" ? "Iniciar sesión" : "Crear cuenta"}
              </button>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}
