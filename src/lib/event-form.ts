import type { EventRecord } from "@/lib/types";

export type EventSettingsForm = {
  name: string;
  startsAt: string;
  requestLimit: string;
  approvalMode: boolean;
  pinRequired: boolean;
  pin: string;
};

export function settingsFormFor(event: EventRecord): EventSettingsForm {
  const startsAt = event.starts_at ? new Date(event.starts_at) : null;
  const localStartsAt = startsAt && !Number.isNaN(startsAt.getTime())
    ? new Date(startsAt.getTime() - startsAt.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
    : "";
  return {
    name: event.name,
    startsAt: localStartsAt,
    requestLimit: String(event.request_limit),
    approvalMode: event.approval_mode,
    pinRequired: event.pin_required,
    pin: "",
  };
}
