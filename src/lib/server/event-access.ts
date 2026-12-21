import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isEventHost, requestHostKey } from "@/lib/server/security";

export async function getAuthenticatedUser() {
  const supabase = await createClient();
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    console.error("Could not read authenticated session:", sessionError.message);
    return null;
  }
  if (!session) return null;

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) {
    console.error("Could not verify authenticated user:", error.message);
    return null;
  }
  return user;
}

export async function isEventManager(slug: string, request: Request) {
  const user = await getAuthenticatedUser();
  if (user) {
    const admin = createAdminClient();
    const { data: event, error } = await admin
      .from("events")
      .select("owner_id")
      .eq("slug", slug)
      .maybeSingle();
    if (error) {
      console.error("Could not verify event ownership:", error.message);
      return false;
    }
    if (event?.owner_id === user.id) return true;
  }
  return isEventHost(slug, requestHostKey(request));
}
