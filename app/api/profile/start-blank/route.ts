// Own build (02-11) · POST /api/profile/start-blank — "I don't have a CV yet". Body: { looking_for }.
// Creates the candidate's profile row (if needed) and an empty draft, then the review form takes over.
// Refused when it would overwrite something: an approved profile (edit it on My profile instead),
// a draft already started, or a CV still being read by the AI.
import { authorize } from "@/lib/api-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { blankDraft, LOOKING_FOR, type LookingFor } from "@/lib/profile/blank";

export async function POST(request: Request) {
  const access = await authorize(request, "candidate");
  if (access.response) return access.response;
  const body = await request.json().catch(() => null);
  const lookingFor = body?.looking_for as LookingFor;
  if (!LOOKING_FOR.includes(lookingFor)) return Response.json({ error: "no_looking_for" }, { status: 400 });

  const userId = access.user.id;
  const admin = createAdminClient();
  const [profile, draft, running] = await Promise.all([
    admin.from("profiles").select("status").eq("user_id", userId).maybeSingle(),
    admin.from("profile_drafts").select("user_id").eq("user_id", userId).maybeSingle(),
    admin.from("extraction_jobs").select("id").eq("user_id", userId).eq("kind", "extract")
      .in("status", ["queued", "processing"]).limit(1),
  ]);
  if (profile.error || draft.error || running.error) return Response.json({ error: "failed" }, { status: 500 });
  if (profile.data?.status === "approved") return Response.json({ error: "already_approved" }, { status: 409 });
  if (draft.data) return Response.json({ error: "draft_exists", redirect: "/candidate/review" }, { status: 409 });
  if (running.data?.length) return Response.json({ error: "extraction_running" }, { status: 409 });

  const row = await admin.from("profiles")
    .upsert({ user_id: userId, looking_for: lookingFor }, { onConflict: "user_id", ignoreDuplicates: true });
  if (row.error) return Response.json({ error: "failed" }, { status: 500 });
  // provider stays null: nobody's AI wrote this draft.
  const saved = await admin.from("profile_drafts").insert({ user_id: userId, data: blankDraft(access.user.email || null, lookingFor) });
  if (saved.error) return Response.json({ error: saved.error.code === "23505" ? "draft_exists" : "failed" }, { status: saved.error.code === "23505" ? 409 : 500 });
  return Response.json({ redirect: "/candidate/review" }, { status: 201 });
}
