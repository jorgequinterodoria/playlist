import { createClient } from "@/lib/supabase/server";
import { requestHostKey, verifyEventHostKey } from "@/lib/server/security";
import { logServerError } from "@/lib/server/logger";

export async function getAuthenticatedUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) {
    const missingSession =
      error.name === "AuthSessionMissingError" || /auth session missing/i.test(error.message);
    if (!missingSession) {
      logServerError("auth.get_user", "Could not verify authenticated user", error);
    }
    return null;
  }
  return user;
}

export async function isEventManager(
  event: { id: string; owner_id: string | null },
  request: Request,
) {
  const hostKey = requestHostKey(request);
  if (hostKey && (await verifyEventHostKey(event.id, hostKey))) return true;
  const user = await getAuthenticatedUser();
  return Boolean(user && event.owner_id === user.id);
}
