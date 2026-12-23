import { createAdminClient } from "@/lib/supabase/admin";
import { hashSecret } from "@/lib/server/security";
import { logServerWarn } from "@/lib/server/logger";

const fallbackBuckets = new Map<string, { count: number; resetAt: number }>();
let warnedRpcFailure = false;

function bucketKey(key: string) {
  return hashSecret(`rate-limit:${key}`);
}

function fallbackEnforce(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = fallbackBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    fallbackBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= limit) return false;
  bucket.count += 1;
  if (fallbackBuckets.size > 2_000) {
    for (const [bucketKey, value] of fallbackBuckets) {
      if (value.resetAt <= now) fallbackBuckets.delete(bucketKey);
    }
  }
  return true;
}

function fallbackCheck(key: string, limit: number) {
  const bucket = fallbackBuckets.get(key);
  if (!bucket || bucket.resetAt <= Date.now()) return true;
  return bucket.count < limit;
}

function warnRpcFailure(error: { message?: string } | null) {
  if (warnedRpcFailure) return;
  warnedRpcFailure = true;
  logServerWarn("rate_limit.fallback", "Rate limit RPC unavailable; using the in-memory fallback. Re-run schema.sql.", {
    error: error?.message ?? "unknown error",
  });
}

async function callRateLimitRpc(
  name: "consume_rate_limit" | "check_rate_limit",
  key: string,
  limit: number,
  windowMs: number,
): Promise<boolean | null> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc(name, {
      p_bucket_key: bucketKey(key),
      p_limit: limit,
      p_window_seconds: Math.max(1, Math.ceil(windowMs / 1000)),
    });
    if (error) {
      warnRpcFailure(error);
      return null;
    }
    return Boolean(data);
  } catch (error) {
    warnRpcFailure(error instanceof Error ? error : null);
    return null;
  }
}

export async function enforceRateLimit(key: string, limit = 12, windowMs = 60_000) {
  const result = await callRateLimitRpc("consume_rate_limit", key, limit, windowMs);
  if (result === null) return fallbackEnforce(key, limit, windowMs);
  return result;
}

export async function checkRateLimit(key: string, limit: number, windowMs: number) {
  const result = await callRateLimitRpc("check_rate_limit", key, limit, windowMs);
  if (result === null) return fallbackCheck(key, limit);
  return result;
}
