import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { syncRealtimeAuth } from "@/lib/supabase/browser";

function fakeClient(session: unknown, error: unknown = null) {
  const setAuth = vi.fn().mockResolvedValue(undefined);
  const client = {
    auth: { getSession: vi.fn().mockResolvedValue({ data: { session }, error }) },
    realtime: { setAuth },
  } as unknown as SupabaseClient;
  return { client, setAuth };
}

describe("syncRealtimeAuth", () => {
  it("sets the access token before a channel subscribes", async () => {
    const { client, setAuth } = fakeClient({ access_token: "host-jwt" });
    await syncRealtimeAuth(client);
    expect(setAuth).toHaveBeenCalledWith("host-jwt");
  });

  it("keeps anonymous guests on the publishable key", async () => {
    const { client, setAuth } = fakeClient(null);
    await syncRealtimeAuth(client);
    expect(setAuth).not.toHaveBeenCalled();
  });

  it("swallows session errors so Realtime can still connect", async () => {
    const { client, setAuth } = fakeClient(null, new Error("network down"));
    await expect(syncRealtimeAuth(client)).resolves.toBeUndefined();
    expect(setAuth).not.toHaveBeenCalled();
  });
});
