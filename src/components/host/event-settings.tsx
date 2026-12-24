"use client";

import { useState } from "react";
import { Check, CircleHelp, LoaderCircle, LockKeyhole, Settings2 } from "lucide-react";
import { settingsFormFor, type EventSettingsForm } from "@/lib/event-form";
import type { EventRecord } from "@/lib/types";

type EventSettingsProps = {
  event: EventRecord;
  saving: boolean;
  onSave: (settings: EventSettingsForm) => Promise<boolean>;
  onTogglePause: () => void;
};

export function EventSettings({ event, saving, onSave, onTogglePause }: EventSettingsProps) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EventSettingsForm>(() => settingsFormFor(event));

  async function submit(formEvent: React.FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const saved = await onSave(form);
    if (saved) setEditing(false);
  }

  return (
    <section className="rounded-3xl border border-line bg-white p-5 shadow-card">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="eyebrow">AJUSTES</p>
          <h2 className="mt-1 font-semibold">Tu evento</h2>
        </div>
        <Settings2 size={17} className="text-muted" />
      </div>
      {editing ? (
        <form onSubmit={submit} className="space-y-3">
          <label className="field-label block">Nombre del evento
            <input required minLength={2} maxLength={100} value={form.name} onChange={(input) => setForm({ ...form, name: input.target.value })} className="input-field mt-1.5" />
          </label>
          <label className="field-label block">Fecha y hora <span className="font-normal text-muted">(opcional)</span>
            <input type="datetime-local" value={form.startsAt} onChange={(input) => setForm({ ...form, startsAt: input.target.value })} className="input-field mt-1.5" />
          </label>
          <label className="field-label block">Límite por persona
            <input type="number" required min={1} max={20} step={1} value={form.requestLimit} onChange={(input) => setForm({ ...form, requestLimit: input.target.value })} className="input-field mt-1.5" />
          </label>
          <label className="field-label block">Modo de pedidos
            <select value={form.approvalMode ? "approval" : "direct"} onChange={(input) => setForm({ ...form, approvalMode: input.target.value === "approval" })} className="input-field mt-1.5">
              <option value="approval">Con aprobación</option>
              <option value="direct">Cola directa</option>
            </select>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-cloud px-3.5 py-3">
            <input type="checkbox" checked={form.pinRequired} onChange={(input) => setForm({ ...form, pinRequired: input.target.checked })} className="mt-0.5 accent-[#6c59c5]" />
            <span>
              <span className="block text-xs font-semibold">Proteger el evento con PIN</span>
              <span className="mt-0.5 block text-[11px] leading-4 text-muted">Al desactivarlo, los invitados ya no necesitarán PIN.</span>
            </span>
          </label>
          {form.pinRequired && (
            <label className="field-label block">PIN nuevo <span className="font-normal text-muted">{event.pin_required ? "(opcional)" : ""}</span>
              <input type="password" autoComplete="new-password" minLength={4} maxLength={12} required={!event.pin_required} value={form.pin} onChange={(input) => setForm({ ...form, pin: input.target.value })} placeholder={event.pin_required ? "En blanco para conservarlo" : "Entre 4 y 12 caracteres"} className="input-field mt-1.5" />
            </label>
          )}
          <p className="flex items-start gap-2 rounded-xl bg-cloud p-3 text-[10px] leading-4 text-muted"><CircleHelp size={13} className="mt-0.5 shrink-0" /> El enlace corto y el QR no cambian. Los ajustes se guardan sin borrar los pedidos existentes.</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => { setForm(settingsFormFor(event)); setEditing(false); }} className="button-subtle flex-1">Cancelar</button>
            <button disabled={saving} className="button-primary flex-1">
              {saving ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}{saving ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="divide-y divide-line">
            <div className="flex items-center justify-between py-3 text-xs"><span className="text-muted">Modo de pedidos</span><span className="font-medium">{event.approval_mode ? "Con aprobación" : "Cola directa"}</span></div>
            <div className="flex items-center justify-between py-3 text-xs"><span className="text-muted">Límite por persona</span><span className="font-medium">{event.request_limit} canciones</span></div>
            <div className="flex items-center justify-between py-3 text-xs"><span className="text-muted">Fecha del evento</span><span className="font-medium">{event.starts_at ? new Date(event.starts_at).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" }) : "Sin fecha"}</span></div>
            <div className="flex items-center justify-between py-3 text-xs"><span className="text-muted">Protección PIN</span><span className="flex items-center gap-1 font-medium">{event.pin_required ? <><LockKeyhole size={13} /> Activada</> : "Desactivada"}</span></div>
          </div>
          <button type="button" onClick={() => { setForm(settingsFormFor(event)); setEditing(true); }} className="button-subtle mt-3 w-full"><Settings2 size={14} /> Editar ajustes</button>
        </>
      )}
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs">
        <span className="text-muted">Estado de pedidos</span>
        <button type="button" onClick={onTogglePause} className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${event.is_paused ? "bg-[#fff0ee] text-[#a14337]" : "bg-[#e7f2d5] text-[#486321]"}`}>
          {event.is_paused ? "En pausa" : "Abiertos"}
        </button>
      </div>
    </section>
  );
}
