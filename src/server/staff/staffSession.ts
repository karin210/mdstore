import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logServerError } from "@/server/logServerError";
import { PROFILES_TABLE } from "@/server/profiles/profiles";
import { api_error } from "@/server/prompts/promptApi";
import { createTokenSupabase } from "@/server/supabase/tokenClient";

/** An admin calling a staff endpoint from a local script: a client that acts as them, and who they are. */
export interface StaffSession {
  supabase: SupabaseClient;
  user_id: string;
  /** Null while the account has no username yet (it can't post until it picks one). */
  username: string | null;
}

export const staff_messages = {
  unauthenticated: "Sign in as an admin and send the access token as a Bearer token.",
  forbidden: "Only admins can use the staff endpoints.",
  unavailable: "The site isn't connected to its database.",
  server_error: "Something went wrong on our side. Please try again in a moment.",
} as const;

/**
 * The admin behind a staff request (`Authorization: Bearer <Supabase access token>`, sent by the scripts in
 * scripts/staff), or the error response to send instead: 401 without a valid token, 403 for anyone who isn't
 * an admin, 503 while Supabase isn't configured. The database still applies row-level security to every query made
 * with the returned client, as for the same user on the site.
 */
export async function get_staff_session(
  request: Request,
  where: string,
): Promise<{ session: StaffSession } | { response: Response }> {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return { response: api_error(401, staff_messages.unauthenticated) };

  const supabase = createTokenSupabase(token);
  if (!supabase) return { response: api_error(503, staff_messages.unavailable) };

  try {
    const { data: claims, error: claims_error } = await supabase.auth.getClaims(token);
    const user_id = claims?.claims.sub;
    if (claims_error || !user_id) return { response: api_error(401, staff_messages.unauthenticated) };

    const { data: is_admin, error: admin_error } = await supabase.rpc("is_admin");
    if (admin_error) throw admin_error;
    if (is_admin !== true) return { response: api_error(403, staff_messages.forbidden) };

    const { data: profile, error: profile_error } = await supabase
      .from(PROFILES_TABLE)
      .select("username")
      .eq("user_id", user_id)
      .maybeSingle<{ username: string }>();
    if (profile_error) throw profile_error;
    return { session: { supabase, user_id, username: profile?.username ?? null } };
  } catch (error) {
    return { response: api_error(500, staff_messages.server_error, logServerError(where, error)) };
  }
}
