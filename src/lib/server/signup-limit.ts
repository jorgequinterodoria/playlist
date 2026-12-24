import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildSignupCapacity,
  parseExtraSignupLimit,
  type SignupCapacity,
} from "@/lib/signup-limit";

export async function loadSignupCapacity(): Promise<SignupCapacity> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  return buildSignupCapacity(data.users.length, parseExtraSignupLimit(process.env.SIGNUP_EXTRA_USERS));
}
