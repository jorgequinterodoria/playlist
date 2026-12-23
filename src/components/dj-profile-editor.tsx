"use client";

import { AtSign, Link2, LoaderCircle, Save, UserRound } from "lucide-react";
import type { DjProfile } from "@/lib/types";

type DjProfileEditorProps = {
  profile: DjProfile;
  loading: boolean;
  saving: boolean;
  saved: boolean;
  onChange: (profile: DjProfile) => void;
  onSave: () => void;
};

export function DjProfileEditor({ profile, loading, saving, saved, onChange, onSave }: DjProfileEditorProps) {
  return (
    <div>
      <div className="mb-4">
        <p className="eyebrow">PERFIL PÚBLICO</p>
        <h2 className="mt-1 text-lg font-semibold">Tu perfil de DJ</h2>
        <p className="mt-1 text-xs leading-5 text-muted">Añade tus datos para mostrarlos debajo del QR en el afiche. Los campos vacíos se omiten.</p>
      </div>
      {loading ? (
        <div role="status" className="flex items-center gap-2 py-4 text-xs text-muted"><LoaderCircle size={15} className="animate-spin text-violet" aria-hidden="true" /> Cargando perfil...</div>
      ) : (
        <form onSubmit={(event) => { event.preventDefault(); onSave(); }} className="space-y-3.5">
          <label className="field-label block">Nombre artístico
            <span className="relative mt-1.5 block">
              <UserRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input value={profile.artistName} onChange={(event) => onChange({ ...profile, artistName: event.target.value })} maxLength={60} placeholder="Ej. DJ Luna" className="input-field input-icon-field" />
            </span>
          </label>
          <label className="field-label block">Instagram
            <span className="relative mt-1.5 block">
              <AtSign size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input value={profile.instagram} onChange={(event) => onChange({ ...profile, instagram: event.target.value })} maxLength={120} placeholder="@tuusuario o enlace al perfil" className="input-field input-icon-field" />
            </span>
          </label>
          <label className="field-label block">Facebook
            <span className="relative mt-1.5 block">
              <Link2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input value={profile.facebook} onChange={(event) => onChange({ ...profile, facebook: event.target.value })} maxLength={120} placeholder="Tu página o enlace al perfil" className="input-field input-icon-field" />
            </span>
          </label>
          {saved && <p role="status" className="text-xs text-[#536b2d]">Perfil guardado.</p>}
          <button disabled={saving} className="button-primary w-full py-3">
            {saving ? <LoaderCircle size={15} className="animate-spin" /> : <Save size={15} />}
            {saving ? "Guardando..." : "Guardar perfil"}
          </button>
        </form>
      )}
    </div>
  );
}
