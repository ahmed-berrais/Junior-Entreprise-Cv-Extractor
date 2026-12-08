// Own build (02-11) · DELETE /api/admin/receptionists/:id — removes a receptionist's account after the
// fair. The check-ins they scanned stay (attendance.checked_in_by is not a foreign key on purpose).
import { z } from "zod";
import { authorize } from "@/lib/api-access";
import { createAdminClient } from "@/lib/supabase/admin";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await authorize(request, "admin");
  if (access.response) return access.response;
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "notFound" }, { status: 404 });
  const admin = createAdminClient();
  const { data } = await admin.auth.admin.getUserById(id);
  // Only a receptionist can be removed here: never a candidate, a company or an admin by mistake.
  if (data.user?.app_metadata?.role !== "receptionist") return Response.json({ error: "notFound" }, { status: 404 });
  const { error } = await admin.auth.admin.deleteUser(id);
  return error ? Response.json({ error: "failed" }, { status: 500 }) : new Response(null, { status: 204 });
}
