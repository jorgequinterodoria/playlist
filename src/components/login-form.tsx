"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LoaderCircle, LogIn, Mail, Radio, UserPlus } from "lucide-react";
import { Brand } from "@/components/brand";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { authErrorMessage } from "@/lib/auth-messages";
import type { SignupCapacity } from "@/lib/signup-limit";

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

async function fetchSignupCapacity(): Promise<SignupCapacity | null> {
  try {
    const response = await fetch("/api/auth/capacity", { cache: "no-store" });
    if (!response.ok) return null;
    const payload = (await response.json()) as Partial<SignupCapacity>;
    if (
      typeof payload.open !== "boolean" ||
      typeof payload.remaining !== "number" ||
      typeof payload.limit !== "number" ||
      typeof payload.used !== "number"
    ) {
      return null;
    }
    return payload as SignupCapacity;
  } catch {
    return null;
  }
}

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [signupSent, setSignupSent] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const [capacity, setCapacity] = useState<SignupCapacity | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchSignupCapacity().then((next) => {
      if (!cancelled && next) setCapacity(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const signupClosed = mode === "signup" && capacity?.open === false;

  function switchMode(nextMode: "login" | "signup") {
    setMode(nextMode);
    setError("");
    setSignupSent(false);
    setCaptchaToken("");
    setCaptchaReset((current) => current + 1);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const supabase = getSupabaseBrowserClient();
      if (mode === "signup") {
        if (TURNSTILE_SITE_KEY && !captchaToken) {
          throw new Error("Completa la verificación antibots para continuar.");
        }
        const latestCapacity = await fetchSignupCapacity();
        if (latestCapacity) {
          setCapacity(latestCapacity);
          if (!latestCapacity.open) {
            throw new Error(
              `El registro está cerrado: ya se ocuparon los ${latestCapacity.limit} lugares para DJs.`,
            );
          }
        }
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            ...(captchaToken ? { captchaToken } : {}),
          },
        });
        if (signUpError) {
          if (signUpError.code === "user_already_exists" || signUpError.code === "email_exists") {
            setSignupSent(true);
            setCaptchaToken("");
            setCaptchaReset((current) => current + 1);
            return;
          }
          throw new Error(authErrorMessage(signUpError));
        }
        if (!data.session) {
          setSignupSent(true);
          setPassword("");
          void fetchSignupCapacity().then((next) => {
            if (next) setCapacity(next);
          });
          return;
        }
        router.replace("/dashboard");
        return;
      }

      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) throw new Error(authErrorMessage(authError));
      router.replace("/dashboard");
    } catch (cause) {
      if (mode === "signup") {
        setCaptchaToken("");
        setCaptchaReset((current) => current + 1);
      }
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
          {signupSent ? (
            <section className="rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
              <span className="grid size-11 place-items-center rounded-2xl bg-violet/10 text-violet"><Mail size={21} /></span>
              <h1 className="mt-5 text-2xl font-semibold tracking-tight">Revisa tu correo</h1>
              <p className="mt-2 text-sm leading-6 text-muted">
                Si <span className="font-medium text-ink">{email.trim()}</span> aún no tiene una cuenta, te enviamos un enlace para confirmarla y activar tu acceso.
              </p>
              <p className="mt-2 text-sm leading-6 text-muted">
                Abre el enlace del correo y después inicia sesión con tu contraseña.
              </p>
              <button type="button" onClick={() => switchMode("login")} className="button-primary mt-5 w-full py-3">
                <LogIn size={16} /> Ir a iniciar sesión
              </button>
            </section>
          ) : (
            <section className="rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
              <span className="grid size-11 place-items-center rounded-2xl bg-violet/10 text-violet"><Radio size={21} /></span>
              <h1 className="mt-5 text-2xl font-semibold tracking-tight">{mode === "login" ? "Bienvenido de vuelta" : "Crea tu cuenta de DJ"}</h1>
              <p className="mt-2 text-sm leading-6 text-muted">
                {mode === "login" ? "Inicia sesión para administrar tus eventos." : "Regístrate para crear y guardar tus eventos. Te enviaremos un correo de confirmación."}
              </p>
              {mode === "signup" && capacity && (
                capacity.open ? (
                  <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#f4f9e6] px-3 py-1.5 text-[11px] font-medium text-[#3f541e]">
                    <span className="live-dot" aria-hidden="true" />
                    Beta limitada: quedan {capacity.remaining} de {capacity.limit} lugares para DJs
                  </p>
                ) : (
                  <p role="status" aria-live="polite" className="mt-3 rounded-xl border border-[#ead5aa] bg-[#fff8e9] px-3 py-2 text-xs leading-5 text-[#6d4b16]">
                    Registro cerrado por ahora: ya se ocuparon los {capacity.limit} lugares para DJs. Si ya tienes cuenta, inicia sesión.
                  </p>
                )
              )}
              <div className="mt-6 flex gap-2 rounded-xl bg-cloud p-1">
                <button type="button" onClick={() => switchMode("login")} aria-pressed={mode === "login"} className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${mode === "login" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Iniciar sesión</button>
                <button type="button" onClick={() => switchMode("signup")} aria-pressed={mode === "signup"} className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${mode === "signup" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Crear cuenta</button>
              </div>
              <form onSubmit={submit} className="mt-5 space-y-4">
                <label className="field-label block">Correo electrónico
                  <input required type="email" maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="tu@correo.com" className="input-field mt-1.5" />
                </label>
                <label className="field-label block">Contraseña
                  <input required minLength={8} maxLength={mode === "signup" ? 128 : undefined} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Al menos 8 caracteres" className="input-field mt-1.5" />
                </label>
                {mode === "signup" && TURNSTILE_SITE_KEY && (
                  <div className="flex justify-center">
                    <TurnstileWidget siteKey={TURNSTILE_SITE_KEY} onToken={setCaptchaToken} resetKey={captchaReset} />
                  </div>
                )}
                {error && <p role="alert" aria-live="assertive" className="rounded-xl bg-[#fff3f1] px-3 py-2 text-xs text-[#a14337]">{error}</p>}
                <button disabled={submitting || signupClosed} className="button-primary w-full py-3">
                  {submitting ? <LoaderCircle size={16} className="animate-spin" /> : mode === "login" ? <LogIn size={16} /> : <UserPlus size={16} />}
                  {submitting ? "Un momento..." : mode === "login" ? "Iniciar sesión" : signupClosed ? "Registro cerrado" : "Crear cuenta"}
                </button>
              </form>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
