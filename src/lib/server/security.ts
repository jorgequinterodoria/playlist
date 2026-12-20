import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export function createHostKey() {
  return randomBytes(32).toString("base64url");
}

export function hashSecret(value: string) {
  const secret = process.env.APP_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("APP_SECRET must contain at least 32 characters.");
  }
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function hashDevice(value: string, scope: string) {
  const secret = process.env.APP_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("APP_SECRET must contain at least 32 characters.");
  }
  return createHmac("sha256", secret).update(`${scope}:${value}`).digest("hex");
}

export async function isEventHost(slug: string, hostKey: string | null) {
  if (!hostKey) return false;
  const admin = createAdminClient();
  const { data: event } = await admin.from("events").select("id").eq("slug", slug).maybeSingle();
  if (!event) return false;
  const { data: secret } = await admin
    .from("event_secrets")
    .select("host_key_hash")
    .eq("event_id", event.id)
    .maybeSingle();
  if (!secret?.host_key_hash) return false;
  const actual = Buffer.from(hashSecret(hostKey), "hex");
  const expected = Buffer.from(secret.host_key_hash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function requestHostKey(request: Request) {
  const authorization = request.headers.get("authorization");
  return authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
}

export function clientDevice(request: Request, bodyDeviceId: unknown) {
  if (typeof bodyDeviceId === "string" && bodyDeviceId.length >= 16 && bodyDeviceId.length <= 128) {
    return bodyDeviceId;
  }
  const forwardedFor = request.headers.get("x-forwarded-for");
  const ip = forwardedFor?.split(",")[0]?.trim() || "unknown";
  return `fallback:${ip}`;
}

export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 54);
}
