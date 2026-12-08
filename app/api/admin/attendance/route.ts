// Own build (02-11) · GET /api/admin/attendance — who came in, when, scanned by whom. Admin only.
import { authorize } from "@/lib/api-access";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const access = await authorize(request, "admin");
  if (access.response) return access.response;
  const { data, error } = await createAdminClient().rpc("admin_attendance");
  if (error) return Response.json({ error: "failed" }, { status: 500 });
  return Response.json({ attendance: data, total: data.length }, { headers: { "Cache-Control": "no-store" } });
}
