// Own build (02-11) · GET /api/admin/jobs?status=failed&limit=100 — extraction tracing for the admin:
// every job live, newest first, with timing and the error. Admin only.
import { authorize } from "@/lib/api-access";
import { createAdminClient } from "@/lib/supabase/admin";

const STATUSES = ["queued", "processing", "done", "failed"];

export async function GET(request: Request) {
  const access = await authorize(request, "admin");
  if (access.response) return access.response;
  const params = new URL(request.url).searchParams;
  const status = params.get("status");
  const limit = Number(params.get("limit") ?? 100);
  if ((status !== null && !STATUSES.includes(status)) || !Number.isInteger(limit) || limit < 1 || limit > 500) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  const { data, error } = await createAdminClient().rpc("admin_jobs", { p_status: status, p_limit: limit });
  if (error) return Response.json({ error: "failed" }, { status: 500 });
  return Response.json({ jobs: data }, { headers: { "Cache-Control": "no-store" } });
}
