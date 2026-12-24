export const DEFAULT_EXTRA_SIGNUP_LIMIT = 20;

export type SignupCapacity = {
  limit: number;
  used: number;
  remaining: number;
  open: boolean;
};

export function parseExtraSignupLimit(raw: string | undefined) {
  if (!raw) return DEFAULT_EXTRA_SIGNUP_LIMIT;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_EXTRA_SIGNUP_LIMIT;
  return parsed;
}

export function buildSignupCapacity(
  existingUsers: number,
  extraLimit = DEFAULT_EXTRA_SIGNUP_LIMIT,
): SignupCapacity {
  const limit = Math.max(0, Math.trunc(extraLimit));
  // The first account is the project owner; the limit counts additional DJs.
  const additionalUsers = Math.max(0, Math.trunc(existingUsers) - 1);
  const used = Math.min(additionalUsers, limit);
  const remaining = Math.max(0, limit - used);
  return { limit, used, remaining, open: remaining > 0 };
}
