// Own build (08-12) · POST /api/reception/guests — the door registers a guest (no student QR).
// Body: { first_name, last_name, phone, goal, heard_from }. Receptionists and the admin only.
// The table is server-only (no policy): companies and candidates never see it.
import { authorize } from "@/lib/api-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { GuestInput } from "@/lib/guests";

export async function POST(request: Request) {
  const access = await authorize(request, ["receptionist", "admin"]);
  if (access.response) return access.response;
  const parsed = GuestInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const { data, error } = await createAdminClient().from("guests")
    .insert({ ...parsed.data, created_by: access.user.id }).select("id, created_at").single();
  if (error || !data) return Response.json({ error: "failed" }, { status: 500 });
  return Response.json({ guest: data }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
