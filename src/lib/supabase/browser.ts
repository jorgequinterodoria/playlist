"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

let client: SupabaseClient | null = null;

export function getSupabaseBrowserClient() {
  const { url, key } = getSupabasePublicConfig();
  client ??= createBrowserClient(url, key);
  return client;
}

// Realtime channels take the JWT from the socket at join time. After a full reload the
// Supabase client initializes auth asynchronously, so subscribing immediately would join
// as `anon` and RLS would hide pending requests from the host until the next reconnect.
export async function syncRealtimeAuth(supabase: SupabaseClient) {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) await supabase.realtime.setAuth(token);
  } catch {
    // Anonymous guests and host-key sessions keep using the publishable key.
  }
}
