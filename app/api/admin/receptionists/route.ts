// Own build (02-11) · The receptionists who scan people in at the door. Admin only.
// GET lists them; POST { name, email } creates one and emails a 10-character access code, the same
// way companies get theirs (S2-04): the code is the password, never stored or logged anywhere.
import { z } from "zod";
import { authorize } from "@/lib/api-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { accessCode } from "@/lib/company";
import { sendAccessCode } from "@/lib/mail";

const ReceptionistInput = z.object({
  name: z.string().trim().min(1).max(160),
  email: z.email().trim().toLowerCase().max(254),
}).strict();

export async function GET(request: Request) {
  const access = await authorize(request, "admin");
  if (access.response) return access.response;
  const { data, error } = await createAdminClient().auth.admin.listUsers({ perPage: 1000 });
  if (error) return Response.json({ error: "failed" }, { status: 500 });
  const receptionists = data.users
    .filter((u) => u.app_metadata?.role === "receptionist")
    .map((u) => ({ id: u.id, email: u.email, name: u.user_metadata?.name ?? null, created_at: u.created_at }));
  return Response.json({ receptionists }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const access = await authorize(request, "admin");
  if (access.response) return access.response;
  const parsed = ReceptionistInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const { name, email } = parsed.data;
  const code = accessCode();
  const { data, error } = await createAdminClient().auth.admin.createUser({
    email, password: code, email_confirm: true, app_metadata: { role: "receptionist" }, user_metadata: { name },
  });
  if (error || !data.user) return Response.json({ error: error?.code === "email_exists" ? "emailUsed" : "failed" }, { status: 400 });
  const receptionist = { id: data.user.id, email, name, created_at: data.user.created_at };
  try { await sendAccessCode({ to: email, name, code, kind: "receptionist" }); }
  catch { return Response.json({ receptionist, warning: "emailFailed" }, { status: 201 }); }
  return Response.json({ receptionist }, { status: 201 });
}
