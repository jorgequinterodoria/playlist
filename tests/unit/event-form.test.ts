import { describe, expect, it } from "vitest";
import { settingsFormFor } from "@/lib/event-form";
import type { EventRecord } from "@/lib/types";

const baseEvent: EventRecord = {
  id: "event-id",
  name: "Boda de Ana y Luis",
  starts_at: "2026-06-15T03:00:00.000Z",
  slug: "boda-ana-luis",
  request_limit: 5,
  approval_mode: true,
  is_paused: false,
  is_public: true,
  pin_required: true,
  created_at: "2026-01-01T00:00:00.000Z",
};

describe("settingsFormFor", () => {
  it("maps event fields into editable form values", () => {
    const form = settingsFormFor(baseEvent);
    expect(form.name).toBe(baseEvent.name);
    expect(form.requestLimit).toBe("5");
    expect(form.approvalMode).toBe(true);
    expect(form.pinRequired).toBe(true);
    expect(form.pin).toBe("");
    expect(form.startsAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });

  it("round-trips the event timestamp through the local datetime input", () => {
    const form = settingsFormFor(baseEvent);
    expect(new Date(form.startsAt).toISOString()).toBe(baseEvent.starts_at);
  });

  it("handles events without a date", () => {
    expect(settingsFormFor({ ...baseEvent, starts_at: null }).startsAt).toBe("");
  });

  it("handles invalid timestamps gracefully", () => {
    expect(settingsFormFor({ ...baseEvent, starts_at: "not-a-date" }).startsAt).toBe("");
  });
});
