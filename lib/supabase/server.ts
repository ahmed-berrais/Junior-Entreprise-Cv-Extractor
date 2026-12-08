// The Supabase client for server components, server functions and API routes.
// It acts as the logged-in user (read from their cookies), so RLS still applies.
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { supabaseUrl } from "./url";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    supabaseUrl(),
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server components can't set cookies. That's fine: proxy.ts refreshes the session.
          }
        },
      },
    },
  );
}
