"use client";

import Link from "next/link";
import { ArrowLeft, Copy, LockKeyhole, ShieldCheck, X } from "lucide-react";
import { Brand } from "@/components/brand";

type DashboardHeaderProps = {
  userEmail: string;
  isSuperAdmin?: boolean;
  connected: boolean;
  onCopyGuestLink: () => void;
  onSignOutHost: () => void;
  onSignOutAccount: () => void;
};

export function DashboardHeader({
  userEmail,
  isSuperAdmin = false,
  connected,
  onCopyGuestLink,
  onSignOutHost,
  onSignOutAccount,
}: DashboardHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-360 items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link href="/" aria-label="Inicio"><Brand /></Link>
          <span className="hidden h-6 w-px bg-line sm:block" />
          <span className="hidden text-xs text-muted sm:block">Panel del anfitrión</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden max-w-40 truncate text-xs text-muted lg:block">{userEmail}</span>
          <span className="flex items-center gap-1.5 rounded-full bg-lime/30 px-2.5 py-1.5 text-[10px] font-medium text-ink sm:px-3 sm:text-xs">
            <span className={`live-dot ${connected ? "" : "opacity-40"}`} /> {connected ? "En vivo" : "Conectando"}
          </span>
          {isSuperAdmin && (
            <Link href="/admin" className="button-subtle px-2.5 sm:px-4" title="Abrir panel de superadmin" aria-label="Abrir panel de superadmin">
              <ShieldCheck size={14} aria-hidden="true" /><span className="hidden sm:inline">Superadmin</span>
            </Link>
          )}
          <button type="button" onClick={onCopyGuestLink} className="button-subtle hidden sm:flex"><Copy size={15} /> Copiar enlace</button>
          <button type="button" onClick={onSignOutHost} className="button-quiet px-2.5 text-xs" title="Volver a mis eventos" aria-label="Volver a mis eventos">
            <ArrowLeft size={15} aria-hidden="true" /><span className="hidden sm:inline" aria-hidden="true">Mis eventos</span>
          </button>
          <button type="button" onClick={onSignOutAccount} className="button-quiet px-2.5 text-xs" title="Cerrar sesión" aria-label="Cerrar sesión">
            <LockKeyhole size={15} aria-hidden="true" /><span className="hidden sm:inline" aria-hidden="true">Salir</span>
          </button>
        </div>
      </div>
    </header>
  );
}

type HostKeyNoticeProps = {
  hostKey: string;
  onCopy: () => void;
  onDismiss: () => void;
};

export function HostKeyNotice({ hostKey, onCopy, onDismiss }: HostKeyNoticeProps) {
  return (
    <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#e7d99a] bg-[#fff9df] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#594a1d]">Guarda tu llave privada de anfitrión</p>
        <p className="mt-1 text-xs text-[#756737]">Se necesita para recuperar este panel. No la compartas con invitados.</p>
        <code className="mt-2 block break-all rounded-lg bg-white/70 px-2.5 py-2 font-mono text-[10px] text-[#514a38]">{hostKey}</code>
      </div>
      <div className="flex shrink-0 gap-2">
        <button type="button" onClick={onCopy} className="button-subtle"><Copy size={14} /> Copiar llave</button>
        <button type="button" onClick={onDismiss} className="button-quiet" aria-label="Cerrar aviso"><X size={15} /></button>
      </div>
    </section>
  );
}
