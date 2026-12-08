// Own build (08-12) · /admin/guests — the guests and professionals registered at the door, newest
// first, with a CSV download for the university after the fair. Admin only (proxy.ts + isAdmin).
import { Suspense } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Download } from "lucide-react";
import { isAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageContainer } from "@/components/site/page-container";
import { PageHeader } from "@/components/kit/page-header";
import { Notice } from "@/components/kit/notice";
import { AutoRefresh } from "@/components/kit/auto-refresh";
import { buttonVariants } from "@/components/ui/button";
import type { Guest } from "@/lib/guests";

export default function GuestsPage() {
  return <PageContainer><Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-card" />}><Content /></Suspense></PageContainer>;
}

async function Content() {
  const [t, format] = await Promise.all([getTranslations("guests"), getFormatter()]);
  if (!(await isAdmin())) return <Notice kind="warning" title={t("adminOnly")} />;
  const { data, error } = await createAdminClient().from("guests")
    .select("id, first_name, last_name, phone, goal, heard_from, created_at").order("created_at", { ascending: false });
  const rows = (data ?? []) as Guest[];

  return (
    <div className="space-y-5">
      <AutoRefresh seconds={15} />
      <PageHeader title={t("adminTitle")} description={t("adminIntro")} actions={
        // A plain link: the browser downloads the file with the admin's own session cookie.
        <a href="/api/admin/guests" className={buttonVariants({ className: "min-h-11 gap-2" })}><Download className="size-4" aria-hidden />{t("download")}</a>
      } />
      {error ? <Notice kind="error" title={t("loadFailed")} /> : (
        <>
          <p className="text-sm font-medium">{t("count", { count: rows.length })}</p>
          {rows.length > 0 && (
            <div className="relative overflow-x-auto rounded-xl border bg-card">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">{t("name")}</th>
                    <th className="px-4 py-3 font-medium">{t("phone")}</th>
                    <th className="px-4 py-3 font-medium">{t("goal")}</th>
                    <th className="px-4 py-3 font-medium">{t("heardFrom")}</th>
                    <th className="px-4 py-3 font-medium">{t("when")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((g) => (
                    <tr key={g.id} className="border-b last:border-0 align-top">
                      <td className="px-4 py-3 font-medium">{g.first_name} {g.last_name}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{g.phone}</td>
                      <td className="px-4 py-3">{g.goal}</td>
                      <td className="px-4 py-3">{t(`heard.${g.heard_from}`)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{format.dateTime(new Date(g.created_at), { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Tunis" })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
