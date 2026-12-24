import { afterEach, describe, expect, it, vi } from "vitest";
import {
  appendRequestId,
  getMyRequestIds,
  parseStoredRequestIds,
  rememberMyRequest,
} from "@/lib/client/my-requests";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("my request storage helpers", () => {
  it("parses stored request ids safely", () => {
    expect([...parseStoredRequestIds(null)]).toEqual([]);
    expect([...parseStoredRequestIds("not json")]).toEqual([]);
    expect([...parseStoredRequestIds('{"id":"one"}')]).toEqual([]);
    expect([...parseStoredRequestIds('["one", 2, "", "two"]')]).toEqual(["one", "two"]);
  });

  it("deduplicates and caps remembered ids, keeping the newest", () => {
    expect([...appendRequestId(["a", "b"], "a")]).toEqual(["b", "a"]);
    expect([...appendRequestId(["a", "b", "c"], "d", 3)]).toEqual(["b", "c", "d"]);
  });

  it("remembers request ids per event and keeps them in memory when storage is blocked", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
      },
    });

    rememberMyRequest("event-a", "req-1");
    expect([...getMyRequestIds("event-a")]).toEqual(["req-1"]);
    expect([...getMyRequestIds("event-b")]).toEqual([]);

    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new Error("blocked");
        },
        setItem: () => {
          throw new Error("blocked");
        },
      },
    });
    const after = rememberMyRequest("event-a", "req-2");
    expect(after.has("req-2")).toBe(true);
    expect(getMyRequestIds("event-a").has("req-2")).toBe(true);
  });
});
