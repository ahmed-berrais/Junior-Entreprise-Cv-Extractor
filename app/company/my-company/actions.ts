"use server";
// Saves what a company may change about itself. The database's own rules apply on top: the update
// runs with the company's client, its row only, and only the columns granted (name, sector,
// description, website).
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const text = (v: FormDataEntryValue | null, max: number) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s.length > max ? null : s;
};

export async function saveCompany(form: FormData) {
  const user = await getCurrentUser();
  if (user?.role !== "company" || user.disabled) redirect("/company/login");
  const name = text(form.get("name"), 120);
  const sector = text(form.get("sector"), 80);
  const description = text(form.get("description"), 600);
  const website = text(form.get("website"), 200);
  if (!name || sector === null || description === null || website === null || (website && !/^https?:\/\/\S+$/i.test(website))) {
    redirect("/company/my-company?error=invalid");
  }
  const supabase = await createClient();
  const { error } = await supabase.from("companies")
    .update({ name, sector: sector || null, description: description || null, website: website || null })
    .eq("user_id", user.id);
  redirect(error ? "/company/my-company?error=failed" : "/company/my-company?saved=1");
}
