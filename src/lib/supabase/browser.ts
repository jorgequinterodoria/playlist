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
