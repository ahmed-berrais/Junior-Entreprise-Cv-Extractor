// S2-06 · /admin — "is everything working?" at a glance, during the upload week and on fair day.
// The counts come from one database call; the failed extractions are the early-warning system:
// many failures with the same message mean the AI quota or a key is the problem, not the candidates.
// Admin only: the role is checked before anything is read (the reads skip the access rules).
import { Suspense } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { PageContainer } from "@/components/site/page-container";
import Link from "next/link";
import { DoorOpen, Building2 } from "lucide-react";
import { PageHeader } from "@/components/kit/page-header";
import { Notice } from "@/components/kit/notice";
import { buttonVariants } from "@/components/ui/button";
import { isAdmin, loadFailedJobs, loadStats, topErrors, type AdminStats } from "@/lib/admin";

export default async function AdminOverviewPage() {
  const t = await getTranslations("admin");
  return (
    <PageContainer>
      <Suspense fallback={<p role="status">{t("loading")}</p>}>
        <Overview />
      </Suspense>
    </PageContainer>
  );
}

const PEOPLE = ["candidates", "approved_profiles", "draft_profiles", "hidden_profiles", "companies", "guests"] as const;
const QUEUE = ["jobs_queued", "jobs_failed_today", "jobs_done_today"] as const;

async function Overview() {
  const t = await getTranslations("admin");
  if (!(await isAdmin())) return <p role="alert">{t("notAdmin")}</p>;

  const [stats, failed] = await Promise.all([loadStats(), loadFailedJobs()]);
  const format = await getFormatter();

  return (
    <>
      <PageHeader title={t("overview.title")} description={t("overview.intro")} actions={<>
        <Link href="/admin/companies" className={buttonVariants({ className: "min-h-11 gap-2" })}><Building2 className="size-4" aria-hidden />{t("overview.addCompany")}</Link>
        <Link href="/reception" className={buttonVariants({ variant: "outline", className: "min-h-11 gap-2" })}><DoorOpen className="size-4" aria-hidden />{t("overview.door")}</Link>
      </>} />

      {!stats ? (
        <Notice kind="error" title={t("overview.unavailable")} />
      ) : (
        <>
          <StatGroup title={t("overview.people")} keys={PEOPLE} stats={stats} />
          <StatGroup title={t("overview.queue")} keys={QUEUE} stats={stats} />
        </>
      )}

      <section className="flex flex-col gap-3" aria-labelledby="failed-jobs">
        <div className="flex flex-col gap-1">
          <h2 id="failed-jobs" className="font-heading text-lg font-semibold">{t("overview.failedTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("overview.failedIntro")}</p>
        </div>

        {failed === null ? (
          <Notice kind="error" title={t("overview.unavailable")} />
        ) : failed.length === 0 ? (
          <Notice kind="success" title={t("overview.noFailed")} />
        ) : (
          <>
            <Card>
              <CardHeader>
                <CardDescription>{t("overview.topErrors", { count: failed.length })}</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-2">
                  {topErrors(failed, t("overview.noMessage")).map((e) => (
                    <li key={e.message} className="flex items-start gap-3 text-sm">
                      <Badge variant="destructive">{e.count}×</Badge>
                      <span>{e.message}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <div className="relative overflow-x-auto rounded-xl border bg-card">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">{t("overview.when")}</th>
                    <th className="px-4 py-3 font-medium">{t("overview.candidate")}</th>
                    <th className="px-4 py-3 font-medium">{t("overview.kind")}</th>
                    <th className="px-4 py-3 font-medium">{t("overview.error")}</th>
                    <th className="px-4 py-3 text-right font-medium">{t("overview.attempts")}</th>
                  </tr>
                </thead>
                <tbody>
                  {failed.map((job) => (
                    <tr key={job.id} className="border-b last:border-0 align-top">
                      <td className="px-4 py-3 whitespace-nowrap">
                        {format.dateTime(new Date(job.failed_at), {
                          dateStyle: "short", timeStyle: "short", timeZone: "Africa/Tunis",
                        })}
                      </td>
                      <td className="px-4 py-3">{job.who ?? "—"}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{t(`overview.kinds.${job.kind}`)}</td>
                      <td className="px-4 py-3">{job.error_message || t("overview.noMessage")}</td>
                      <td className="px-4 py-3 text-right">{job.attempts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </>
  );
}

async function StatGroup({ title, keys, stats }: { title: string; keys: readonly (keyof AdminStats)[]; stats: AdminStats }) {
  const t = await getTranslations("admin.overview.stats");
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-lg font-semibold">{title}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {keys.map((key) => {
          const alarm = key === "jobs_failed_today" && stats[key] > 0;
          return (
            <div key={key} className="rounded-2xl border bg-card p-4 sm:p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t(key)}</p>
              <p data-stat={key} className={`mt-2 font-heading text-3xl font-bold tabular-nums ${alarm ? "text-destructive" : key === "approved_profiles" ? "text-primary" : ""}`}>
                {stats[key]}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
