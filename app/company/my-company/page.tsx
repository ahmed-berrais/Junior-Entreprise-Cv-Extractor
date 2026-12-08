// S2-09 · "My company": what recruiters at this company can see and change about their account.
// The access code is never shown: it is stored hashed, so not even the club can read it back.
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageContainer } from "@/components/site/page-container";
import { PageHeader } from "@/components/kit/page-header";
import { Surface } from "@/components/kit/surface";
import { Notice } from "@/components/kit/notice";
import { Chip } from "@/components/kit/chip";
import { Button } from "@/components/ui/button";
import { saveCompany } from "./actions";

type Params = Promise<{ saved?: string; error?: string }>;

export default function MyCompanyPage({ searchParams }: { searchParams: Params }) {
  return (
    <PageContainer className="max-w-3xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-card" />}><Content searchParams={searchParams} /></Suspense>
    </PageContainer>
  );
}

const field = "h-11 w-full rounded-xl border border-input/40 bg-background px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

async function Content({ searchParams }: { searchParams: Params }) {
  const [{ saved, error }, user, t] = await Promise.all([searchParams, getCurrentUser(), getTranslations("myCompany")]);
  if (!user || user.role !== "company") return <Notice kind="warning" title={t("companiesOnly")} />;
  const supabase = await createClient();
  const { data: c } = await supabase.from("companies").select("name, sector, description, website, email, disabled").eq("user_id", user.id).maybeSingle();
  if (!c) return <Notice kind="error" title={t("failed")} />;

  return (
    <div className="space-y-5">
      <PageHeader title={c.name} description={t("intro")} />
      {saved && <Notice kind="success" title={t("saved")} />}
      {error === "invalid" && <Notice kind="error" title={t("invalid")} />}
      {error === "failed" && <Notice kind="error" title={t("failed")} />}

      <Surface title={t("account")}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div><dt className="text-sm text-muted-foreground">{t("loginEmail")}</dt><dd className="mt-1 break-all font-medium">{c.email ?? user.email}</dd></div>
          <div><dt className="text-sm text-muted-foreground">{t("status")}</dt><dd className="mt-1">{c.disabled ? <Chip tone="danger">{t("disabled")}</Chip> : <Chip tone="success">{t("active")}</Chip>}</dd></div>
        </dl>
        <p className="mt-4 text-sm text-muted-foreground">{t("codeHint")}</p>
      </Surface>

      <Surface title={t("details")}>
        <form action={saveCompany} className="grid gap-4">
          <label className="grid gap-1.5"><span className="text-sm font-medium">{t("name")}</span>
            <input name="name" required maxLength={120} defaultValue={c.name} className={field} /></label>
          <label className="grid gap-1.5"><span className="text-sm font-medium">{t("sector")}</span>
            <input name="sector" maxLength={80} defaultValue={c.sector ?? ""} placeholder={t("sectorPlaceholder")} className={field} /></label>
          <label className="grid gap-1.5"><span className="text-sm font-medium">{t("website")}</span>
            <input name="website" type="url" maxLength={200} defaultValue={c.website ?? ""} placeholder="https://" className={field} /></label>
          <label className="grid gap-1.5"><span className="text-sm font-medium">{t("description")}</span>
            <textarea name="description" maxLength={600} rows={4} defaultValue={c.description ?? ""} placeholder={t("descriptionPlaceholder")}
              className="w-full rounded-xl border border-input/40 bg-background px-3 py-2.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" /></label>
          <div><Button type="submit" className="min-h-11 px-6">{t("save")}</Button></div>
        </form>
      </Surface>
    </div>
  );
}
