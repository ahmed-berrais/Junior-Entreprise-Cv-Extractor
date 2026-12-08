// Where server code reaches Supabase. On the VM Supabase runs on the same machine, behind Caddy:
// SUPABASE_INTERNAL_URL=http://127.0.0.1:8080 keeps every server call local instead of going out
// through Cloudflare and back (own build, 03-11). Unset (local, CI) = the public URL, as before.
// Server-only on purpose: no NEXT_PUBLIC_ prefix, and the browser never talks to Supabase here.
export function supabaseUrl(): string {
  return process.env.SUPABASE_INTERNAL_URL || process.env.NEXT_PUBLIC_SUPABASE_URL!;
}
