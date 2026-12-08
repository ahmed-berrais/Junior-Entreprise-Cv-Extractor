// Own build (02-11): door scanner input, the reception role, the blank profile, the access-code email.
import { test } from "node:test";
import assert from "node:assert/strict";
import { publicIdFromScan } from "@/lib/reception";
import { canAccess, homeFor, loginFor, pageRedirect, requiredRole } from "@/lib/access";
import { blankDraft } from "@/lib/profile/blank";
import { DraftSchema } from "@/lib/profile/draft-schema";
import { checkApproval } from "@/lib/profile/approval";
import { accessCodeMail } from "@/lib/mail-text";

test("the door scanner accepts the QR's profile URL or the code alone, nothing else", () => {
  assert.equal(publicIdFromScan("https://cv.pristini.tn/p/Ab3_x-9Kq2LmN0pQrS4t"), "Ab3_x-9Kq2LmN0pQrS4t");
  assert.equal(publicIdFromScan("  Ab3_x-9Kq2LmN0pQrS4t \n"), "Ab3_x-9Kq2LmN0pQrS4t");
  for (const bad of ["", "short", "https://evil.example/p/x' or 1=1--", "https://cv.pristini.tn/p/abc12345/extra",
    "https://cv.pristini.tn/admin", "javascript:alert(1)", 42, null, "a".repeat(65)]) {
    assert.equal(publicIdFromScan(bad), null, String(bad));
  }
});

test("the reception space is for receptionists and the admin only", () => {
  assert.equal(requiredRole("/reception"), "receptionist");
  assert.equal(requiredRole("/api/reception/check-in"), "receptionist");
  assert.equal(requiredRole("/reception/login"), null);
  assert.equal(requiredRole("/api/reception/auth"), null);
  assert.ok(canAccess("/api/reception/check-in", "receptionist"));
  assert.ok(canAccess("/api/reception/check-in", "admin"), "the admin can run the door too");
  for (const role of ["candidate", "company", null] as const) assert.equal(canAccess("/api/reception/check-in", role), false);
  assert.equal(pageRedirect("/reception", null), loginFor.receptionist);
  assert.equal(pageRedirect("/reception", "company"), homeFor.company);
  // a receptionist is not a narrower company or admin: no CVs, no admin pages
  for (const path of ["/p/Ab3_x-9Kq2LmN0pQ", "/company/cvs", "/admin", "/api/admin/attendance"]) {
    assert.equal(canAccess(path, "receptionist"), false, path);
  }
});

test("a blank profile is a valid draft for the review form, and can't be approved until filled in", () => {
  const draft = blankDraft("amira@test.local", "pfe");
  assert.ok(DraftSchema.safeParse(draft).success, "the review form must open it");
  assert.equal(draft.looking_for, "pfe");
  assert.equal(draft.basics.email, "amira@test.local");
  const check = checkApproval(draft);
  assert.equal(check.ok, false);
  assert.deepEqual(check.ok ? [] : check.fields, ["basics.name"], "only the name is missing to approve");
});

test("the access-code email: right login page per role, the code, plain text, both languages", () => {
  const company = accessCodeMail({ to: "hr@acme.tn", name: "Acme", code: "Ab3dE5fG7h", kind: "company" }, "https://cv.pristini.tn");
  assert.match(company.text, /https:\/\/cv\.pristini\.tn\/company\/login/);
  const door = accessCodeMail({ to: "door@club.tn", name: "Sami", code: "Zx9Yw8Vu7t", kind: "receptionist" }, "https://cv.pristini.tn");
  assert.match(door.text, /https:\/\/cv\.pristini\.tn\/reception\/login/);
  assert.match(door.text, /Access code: Zx9Yw8Vu7t/);
  assert.match(door.text, /Code d’accès : Zx9Yw8Vu7t/);
  assert.match(door.subject, /Reception/);
  const evil = accessCodeMail({ to: "x@y.tn", name: "<script>alert(1)</script>", code: "c", kind: "company" }, "https://a.tn");
  assert.doesNotMatch(JSON.stringify(Object.keys(evil)), /html/, "plain text only, no html field");
});
