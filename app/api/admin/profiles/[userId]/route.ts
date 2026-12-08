// S2-06 · DELETE /api/admin/profiles/:userId — the admin deletes a junk, abusive or test candidate.
// 08-12 (Ahmed): the whole account goes, not only the profile. Keeping the login left deleted
// candidates in the overview count and in the attendance list. Profile, draft and CV jobs go first
// (admin_delete_profile, which returns the waiting CV files), then the login itself; the check-in
// and anything else keyed to the account cascades. Candidates only: never a company or staff.
// Any CV file still waiting in uploads-tmp is removed too (rule 2: no CV file is kept).
import { isAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const error = (status: number, code: string) => Response.json({ error: code }, { status });

export async function DELETE(_request: Request, { params }: { params: Promise<{ userId: string }> }) {
  if (!(await isAdmin())) return error(403, "not_admin");

  const { userId } = await params;
  if (!UUID.test(userId)) return error(404, "not_found");

  const admin = createAdminClient();
  const { data: found } = await admin.auth.admin.getUserById(userId);
  if (found.user?.app_metadata?.role !== "candidate") return error(404, "not_found");

  // null = there was no profile (signed up, never uploaded): nothing to clean, the login still goes.
  const { data: files, error: failed } = await admin.rpc("admin_delete_profile", { p_user_id: userId });
  if (failed) return error(500, "delete_failed");

  if (Array.isArray(files) && files.length) {
    // The profile is already gone, so this can't be undone: if storage fails, say so in the server log
    // with the paths, so the admin can remove them by hand in the Supabase dashboard.
    const { error: storageFailed } = await admin.storage.from("uploads-tmp").remove(files as string[]);
    if (storageFailed) console.error("admin delete: CV files left in uploads-tmp", files, storageFailed.message);
  }

  const { error: loginFailed } = await admin.auth.admin.deleteUser(userId);
  if (loginFailed) return error(500, "delete_failed");
  return new Response(null, { status: 204 });
}
