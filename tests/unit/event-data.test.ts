import { describe, expect, it } from "vitest";
import { historyKeysetFilter, isValidHistoryTimestamp } from "@/lib/server/event-data";

describe("isValidHistoryTimestamp", () => {
  it("accepts ISO timestamps with microseconds and offsets", () => {
    expect(isValidHistoryTimestamp("2026-12-23T15:51:06.181246+00:00")).toBe(true);
    expect(isValidHistoryTimestamp("2026-12-23T15:51:06.181Z")).toBe(true);
  });

  it("rejects malformed values and filter injection attempts", () => {
    expect(isValidHistoryTimestamp("not-a-date")).toBe(false);
    expect(isValidHistoryTimestamp("2026-13-99T00:00:00Z")).toBe(false);
    expect(isValidHistoryTimestamp("2026-01-01T00:00:00.000Z,id.gt.0")).toBe(false);
    expect(isValidHistoryTimestamp("2026-01-01T00:00:00.000Z)")).toBe(false);
  });
});

describe("historyKeysetFilter", () => {
  it("compares timestamps and falls back to id for identical timestamps", () => {
    const before = "2026-12-23T15:51:06.181246+00:00";
    const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    expect(historyKeysetFilter(before, id)).toBe(
      `created_at.lt.${before},and(created_at.eq.${before},id.lt.${id})`,
    );
  });
});
