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
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");
    const supabase = getSupabaseBrowserClient();
    const result = mode === "signup"
      ? await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password });

    if (result.error) {
      setError(result.error.message);
      setSubmitting(false);
      return;
    }

    if (mode === "signup" && !result.data.session) {
      setMessage("Revisa tu correo y confirma la cuenta para poder entrar.");
      setSubmitting(false);
      return;
    }

    router.replace("/dashboard");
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
              <button type="button" onClick={() => { setMode("login"); setError(""); setMessage(""); }} className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${mode === "login" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Iniciar sesión</button>
              <button type="button" onClick={() => { setMode("signup"); setError(""); setMessage(""); }} className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${mode === "signup" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Crear cuenta</button>
            </div>
            <form onSubmit={submit} className="mt-5 space-y-4">
              <label className="field-label block">Correo electrónico
                <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="tu@correo.com" className="input-field mt-1.5" />
              </label>
              <label className="field-label block">Contraseña
                <input required minLength={8} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Al menos 8 caracteres" className="input-field mt-1.5" />
              </label>
              {error && <p role="alert" className="rounded-xl bg-[#fff3f1] px-3 py-2 text-xs text-[#a14337]">{error}</p>}
              {message && <p role="status" className="rounded-xl bg-[#eef5e5] px-3 py-2 text-xs text-[#536b2d]">{message}</p>}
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
