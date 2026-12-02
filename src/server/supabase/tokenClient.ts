import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/env";

/**
 * Supabase client that acts as the user whose access token a script sent (`Authorization: Bearer …`), for
 * the staff endpoints a local script calls without browser cookies. Row-level security and `is_admin()` see
 * that user, as with the cookie client. Returns null while Supabase isn't configured.
 */
export function createTokenSupabase(access_token: string): SupabaseClient | null {
  const env = getSupabaseEnv();
  if (!env) return null;

  return createClient(env.url, env.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${access_token}` } },
  });
}
