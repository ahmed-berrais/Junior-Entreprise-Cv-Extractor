// Own build (02-11) · POST /api/reception/check-in — the door scanner at the fair entrance.
// Body: { code } = what the camera read (the QR's profile URL) or the code typed by hand.
// Receptionists and the admin only. Answers { status, name, checked_in_at }:
//   checked_in = welcome, first time · already = came in before, at checked_in_at · unknown = no such QR
import { authorize } from "@/lib/api-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicIdFromScan } from "@/lib/reception";

export async function POST(request: Request) {
  const access = await authorize(request, ["receptionist", "admin"]);
  if (access.response) return access.response;
  const body = await request.json().catch(() => null);
  const publicId = publicIdFromScan(body?.code);
  if (!publicId) return Response.json({ status: "unknown" }, { status: 400 });

  const { data, error } = await createAdminClient().rpc("check_in", { p_public_id: publicId, p_by: access.user.id });
  const row = Array.isArray(data) ? data[0] : null;
  if (error || !row) return Response.json({ error: "failed" }, { status: 500 });
  return Response.json(
    { status: row.status, name: row.name, checked_in_at: row.checked_in_at },
    { status: row.status === "unknown" ? 404 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
