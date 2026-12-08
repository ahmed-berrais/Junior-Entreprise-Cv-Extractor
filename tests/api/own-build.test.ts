// Own build (02-11): the door check-in, the attendance list, extraction tracing, receptionists,
// "I don't have a CV yet" and the admin's Show QR. Against the running app and the local Supabase.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { admin, APP_URL, createUser, deleteTestUsers } from "./helpers";

type User = Awaited<ReturnType<typeof createUser>>;
let boss: User, door: User, candidate: User, company: User, student: User;
let publicId: string;

const call = (user: User | null, path: string, body?: unknown, method?: string) =>
  fetch(`${APP_URL}${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: { ...(user ? { cookie: user.cookie } : {}), origin: APP_URL, "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

before(async () => {
  [boss, door, candidate, company, student] = await Promise.all([
    createUser("admin"), createUser("receptionist"), createUser("candidate"), createUser("company"), createUser("candidate"),
  ]);
  await admin.from("companies").insert({ user_id: company.id, name: "Test company" });
  const { data } = await admin.from("profiles").insert({
    user_id: student.id, status: "approved", looking_for: "pfe", approved_at: new Date().toISOString(),
    data: { basics: { name: "Door Test Student" } },
  }).select("public_id").single();
  publicId = data!.public_id;
});
after(deleteTestUsers);

// ── door check-in ────────────────────────────────────────────────────────
test("the door scanner checks a student in once, from the QR's URL", async () => {
  const first = await call(door, "/api/reception/check-in", { code: `${APP_URL}/p/${publicId}` });
  assert.equal(first.status, 200);
  const body = await first.json();
  assert.equal(body.status, "checked_in");
  assert.equal(body.name, "Door Test Student");

  const again = await (await call(boss, "/api/reception/check-in", { code: publicId })).json();
  assert.equal(again.status, "already", "the admin can scan too, and a second scan is 'already'");
  assert.equal(again.checked_in_at, body.checked_in_at, "the first time is kept");
  const { count } = await admin.from("attendance").select("*", { count: "exact", head: true }).eq("user_id", student.id);
  assert.equal(count, 1);
});

test("the door scanner refuses junk, unknown codes, other roles and other sites", async () => {
  assert.equal((await call(door, "/api/reception/check-in", { code: "https://evil.example/x" })).status, 400);
  assert.equal((await call(door, "/api/reception/check-in", { code: "NoSuchCode123456" })).status, 404);
  assert.equal((await call(null, "/api/reception/check-in", { code: publicId })).status, 401);
  for (const user of [candidate, company]) {
    assert.equal((await call(user, "/api/reception/check-in", { code: publicId })).status, 403);
  }
  const csrf = await fetch(`${APP_URL}/api/reception/check-in`, {
    method: "POST", headers: { cookie: door.cookie, origin: "https://other.example", "content-type": "application/json" },
    body: JSON.stringify({ code: publicId }),
  });
  assert.equal(csrf.status, 403, "a form on another site can't check people in");
});

test("the attendance list is for the admin only, and says who scanned", async () => {
  const list = await (await call(boss, "/api/admin/attendance")).json();
  const row = list.attendance.find((r: { user_id: string }) => r.user_id === student.id);
  assert.ok(row, "the student is on the list");
  assert.equal(row.checked_in_by, door.email);
  for (const user of [door, candidate, company]) assert.equal((await call(user, "/api/admin/attendance")).status, 403);
});

// ── extraction tracing ───────────────────────────────────────────────────
test("extraction tracing lists jobs for the admin, filtered by status, and checks its parameters", async () => {
  await admin.from("extraction_jobs").insert({ user_id: candidate.id, kind: "extract", status: "failed", error_message: "Gemini quota reached" });
  const failed = await (await call(boss, "/api/admin/jobs?status=failed")).json();
  assert.ok(failed.jobs.some((j: { user_id: string; error_message: string }) => j.user_id === candidate.id && j.error_message === "Gemini quota reached"));
  assert.ok(failed.jobs.every((j: { status: string }) => j.status === "failed"));
  assert.equal((await call(boss, "/api/admin/jobs?status=whatever")).status, 400);
  assert.equal((await call(boss, "/api/admin/jobs?limit=0")).status, 400);
  assert.equal((await call(company, "/api/admin/jobs")).status, 403);
});

// ── receptionists ────────────────────────────────────────────────────────
test("the admin creates a receptionist, sees them, and removes them; nothing else is removable there", async () => {
  const email = `door-${Date.now()}@example.com`;
  const created = await call(boss, "/api/admin/receptionists", { name: "Sami", email });
  assert.equal(created.status, 201);
  const { receptionist } = await created.json();
  const { data } = await admin.auth.admin.getUserById(receptionist.id);
  assert.equal(data.user?.app_metadata?.role, "receptionist");
  const list = await (await call(boss, "/api/admin/receptionists")).json();
  assert.ok(list.receptionists.some((r: { email: string }) => r.email === email));

  assert.equal((await call(boss, `/api/admin/receptionists/${candidate.id}`, undefined, "DELETE")).status, 404, "a candidate can't be deleted here");
  assert.equal((await call(door, "/api/admin/receptionists", { name: "X", email: "x@example.com" })).status, 403);
  assert.equal((await call(boss, `/api/admin/receptionists/${receptionist.id}`, undefined, "DELETE")).status, 204);
  assert.equal((await admin.auth.admin.getUserById(receptionist.id)).data.user, null);
});

// ── "I don't have a CV yet" ──────────────────────────────────────────────
test("a candidate without a CV starts a blank profile, once, and lands on the review form", async () => {
  const fresh = await createUser("candidate");
  assert.equal((await call(fresh, "/api/profile/start-blank", { looking_for: "nothing" })).status, 400);
  const started = await call(fresh, "/api/profile/start-blank", { looking_for: "internship" });
  assert.equal(started.status, 201);
  assert.equal((await started.json()).redirect, "/candidate/review");
  const { data: draft } = await admin.from("profile_drafts").select("data, provider").eq("user_id", fresh.id).single();
  assert.equal(draft!.data.looking_for, "internship");
  assert.equal(draft!.provider, null, "no AI wrote it");
  const { count: jobs } = await admin.from("extraction_jobs").select("*", { count: "exact", head: true }).eq("user_id", fresh.id);
  assert.equal(jobs, 0, "no upload, no job, no file");

  assert.equal((await call(fresh, "/api/profile/start-blank", { looking_for: "pfe" })).status, 409, "never overwrites a draft");
  assert.equal((await call(student, "/api/profile/start-blank", { looking_for: "pfe" })).status, 409, "nor an approved profile");
  assert.equal((await call(company, "/api/profile/start-blank", { looking_for: "pfe" })).status, 403);

  const review = await (await fetch(`${APP_URL}/candidate/review`, { headers: { cookie: fresh.cookie } })).text();
  assert.match(review, /<form/, "the review form opens the blank draft");
});

// ── the admin's Show QR ──────────────────────────────────────────────────
test("the admin sees a candidate's QR on screen, as an inline SVG, never a download", async () => {
  const response = await call(boss, `/api/admin/candidates/${student.id}/qr`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/svg+xml");
  assert.doesNotMatch(response.headers.get("content-disposition") ?? "", /attachment/);
  assert.match(await response.text(), /<svg/);
  for (const user of [door, candidate, company]) assert.equal((await call(user, `/api/admin/candidates/${student.id}/qr`)).status, 403);
});
