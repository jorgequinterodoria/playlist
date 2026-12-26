import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Only routes that read the Supabase session need cookie refresh.
  matcher: ["/dashboard/:path*", "/admin/:path*", "/login", "/auth/:path*"],
};
