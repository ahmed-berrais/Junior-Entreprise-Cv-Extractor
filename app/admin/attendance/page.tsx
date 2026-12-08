// Own build (02-11) · /admin/attendance — who came in at the door, when, and scanned by whom.
import { Suspense } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { BadgeCheck } from "lucide-react";
import { isAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageContainer } from "@/components/site/page-container";
import { PageHeader } from "@/components/kit/page-header";
import { Notice } from "@/components/kit/notice";
import { StatTile } from "@/components/kit/stat-tile";
import { EmptyState } from "@/components/kit/empty-state";
import { AutoRefresh } from "@/components/kit/auto-refresh";

type Row = { user_id: string; name: string | null; email: string | null; checked_in_at: string; checked_in_by: string | null };

export default function AttendancePage() {
  return <PageContainer><Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-card" />}><Content /></Suspense></PageContainer>;
}

async function Content() {
  const [t, format] = await Promise.all([getTranslations("attendance"), getFormatter()]);
  if (!(await isAdmin())) return <Notice kind="warning" title={t("adminOnly")} />;
  const { data, error } = await createAdminClient().rpc("admin_attendance");
  const rows = (data ?? []) as Row[];
  const scanners = new Set(rows.map((r) => r.checked_in_by).filter(Boolean)).size;

  return (
    <div className="space-y-5">
      <AutoRefresh seconds={15} />
      <PageHeader title={t("title")} description={t("intro")} />
      {error ? <Notice kind="error" title={t("failed")} /> : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <StatTile label={t("total")} value={rows.length} tone="success" />
            <StatTile label={t("scanners")} value={scanners} />
          </div>
          {rows.length === 0 ? <EmptyState icon={BadgeCheck} title={t("empty")} text={t("emptyHint")} /> : (
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {rows.map((r) => (
                <li key={r.user_id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
                  <div className="min-w-0"><p className="truncate font-medium">{r.name ?? "—"}</p><p className="truncate text-sm text-muted-foreground">{r.email}</p></div>
                  <div className="text-right text-sm"><p className="font-medium tabular-nums">{format.dateTime(new Date(r.checked_in_at), { timeStyle: "short", timeZone: "Africa/Tunis" })}</p>
                    {r.checked_in_by && <p className="text-muted-foreground">{t("by", { who: r.checked_in_by })}</p>}</div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
