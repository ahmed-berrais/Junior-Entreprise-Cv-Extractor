// The Supabase client with the SERVICE ROLE key: it skips every database rule.
// Server only. "server-only" makes the build fail if a browser component imports this file.
import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./url";

export function createAdminClient() {
  return createSupabaseClient(
    supabaseUrl(),
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
