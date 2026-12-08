// Own build (02-11) · /admin/jobs — extraction tracing: every CV job live, newest first, with how
// long it took, how many attempts, and the error. Failures stand out. Refreshes every 10 s.
import { Suspense } from "react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { Workflow } from "lucide-react";
import { isAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageContainer } from "@/components/site/page-container";
import { PageHeader } from "@/components/kit/page-header";
import { Notice } from "@/components/kit/notice";
import { Chip, type ChipTone } from "@/components/kit/chip";
import { EmptyState } from "@/components/kit/empty-state";
import { AutoRefresh } from "@/components/kit/auto-refresh";
import { cn } from "cn";

const STATUSES = ["queued", "processing", "failed", "done"] as const;
type Status = (typeof STATUSES)[number];
const TONE: Record<Status, ChipTone> = { queued: "neutral", processing: "primary", failed: "danger", done: "success" };
type Job = { id: string; who: string | null; kind: string; status: Status; attempts: number; error_message: string | null; created_at: string; seconds: number | null };

export default function JobsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return <PageContainer><Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-card" />}><Content searchParams={searchParams} /></Suspense></PageContainer>;
}

async function Content({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ status: raw }, t, format] = await Promise.all([searchParams, getTranslations("jobs"), getFormatter()]);
  if (!(await isAdmin())) return <Notice kind="warning" title={t("adminOnly")} />;
  const status = (STATUSES as readonly string[]).includes(raw ?? "") ? (raw as Status) : null;
  const { data, error } = await createAdminClient().rpc("admin_jobs", { p_status: status, p_limit: 200 });
  const jobs = (data ?? []) as Job[];
  const kinds = await getTranslations("admin.overview.kinds");

  return (
    <div className="space-y-5">
      <AutoRefresh seconds={10} />
      <PageHeader title={t("title")} description={t("intro")} />
      <nav aria-label={t("filter")} className="flex flex-wrap gap-2">
        {[null, ...STATUSES].map((s) => (
          <Link key={s ?? "all"} href={s ? `/admin/jobs?status=${s}` : "/admin/jobs"} aria-current={s === status ? "true" : undefined}
            className={cn("inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium",
              s === status ? "border-primary bg-primary-soft text-primary" : "bg-card hover:border-primary/40")}>
            {s ? t(`status.${s}`) : t("all")}
          </Link>
        ))}
      </nav>
      {error && <Notice kind="error" title={t("failed")} />}
      {!error && jobs.length === 0 && <EmptyState icon={Workflow} title={t("empty")} text={t("emptyHint")} />}
      {jobs.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {jobs.map((j) => (
            <li key={j.id} className={cn("grid gap-2 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center sm:px-5", j.status === "failed" && "bg-destructive-soft/50")}>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip tone={TONE[j.status]}>{t(`status.${j.status}`)}</Chip>
                  <span className="truncate font-medium">{j.who ?? "—"}</span>
                  <span className="text-sm text-muted-foreground">{j.kind === "extract" || j.kind === "embed" ? kinds(j.kind) : j.kind}</span>
                </div>
                {j.error_message && <p className="text-sm text-destructive">{j.error_message}</p>}
              </div>
              <div className="flex gap-4 text-sm text-muted-foreground sm:justify-end">
                <span className="tabular-nums">{format.dateTime(new Date(j.created_at), { timeStyle: "short", dateStyle: "short", timeZone: "Africa/Tunis" })}</span>
                {j.seconds != null && <span className="tabular-nums">{t("seconds", { s: j.seconds })}</span>}
                <span className="tabular-nums">{t("attempts", { n: j.attempts })}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
