// S2-10 / S2-14 · Where recruiters spend the fair: search, filter, open a profile.
// A plain GET form rendered on the server: the search runs on Enter, never on each keystroke
// (every search with text costs one embedding call), the URL can be shared, and it works
// without client JavaScript. The database's rules apply: a disabled company finds nobody.
import { Suspense } from "react";
import Link from "next/link";
import { getMessages, getTranslations } from "next-intl/server";
import { ScanLine, Search, SearchX } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseSearchParams } from "@/lib/search/params";
import { embedQuery } from "@/lib/search/embed-query";
import { runSearch, type SearchResponse } from "@/lib/search/run-search";
import { ProfileSchema } from "@/lib/profile/schema.gen";
import { PageContainer } from "@/components/site/page-container";
import { PageHeader } from "@/components/kit/page-header";
import { Notice } from "@/components/kit/notice";
import { EmptyState } from "@/components/kit/empty-state";
import { CandidateCard } from "@/components/company/candidate-card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";

const PAGE_SIZE = 20;
const DOMAINS = ProfileSchema.shape.classification.shape.domain.options;
const LOOKING = ["pfe", "internship", "job"] as const;
type Params = Record<string, string | string[] | undefined>;

export default function CvsPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <PageContainer>
      <Suspense fallback={<GridSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

function toUrlParams(p: Params) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) for (const one of [v].flat()) if (one) u.append(k, one);
  return u;
}

async function Content({ searchParams }: { searchParams: Promise<Params> }) {
  const [raw, user, t, m] = await Promise.all([searchParams, getCurrentUser(), getTranslations("cvs"), getMessages()]);
  if (user?.role === "company" && user.disabled) return <Notice kind="error" title={t("disabled")} />;

  const params = toUrlParams(raw);
  const parsed = parseSearchParams(params);
  const q = params.get("q") ?? "";
  const looking = params.get("looking_for") ?? "";
  const domain = params.get("domain") ?? "";
  const city = params.get("city") ?? "";

  let result: SearchResponse | null = null;
  let failed = false;
  if (parsed.ok) {
    const supabase = await createClient();
    try {
      result = await runSearch(parsed.value, { embed: (text) => embedQuery(text), search: (args) => supabase.rpc("search_profiles", args) });
    } catch { failed = true; }
  }

  const opportunities = m.myProfile.opportunities as Record<string, string>;
  const domains = m.review.domains as Record<string, string>;
  const short = m.cvs.short as Record<string, string>;
  const link = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k); }
    next.delete("page");
    const s = next.toString();
    return s ? `/company/cvs?${s}` : "/company/cvs";
  };
  const page = result?.page ?? 1;
  const pages = result ? Math.max(1, Math.ceil(result.total / PAGE_SIZE)) : 1;
  const pageLink = (n: number) => { const next = new URLSearchParams(params); next.set("page", String(n)); return `/company/cvs?${next}`; };
  const filtering = Boolean(q || looking || domain || city);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={result ? (q ? t("countRanked", { count: result.total }) : t("count", { count: result.total })) : t("intro")}
        actions={<Link href="/company/scan" className={cn(buttonVariants(), "min-h-11 gap-2")}><ScanLine className="size-4" aria-hidden />{t("scan")}</Link>}
      />

      <form method="get" action="/company/cvs" className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
        {looking && <input type="hidden" name="looking_for" value={looking} />}
        <div className="flex flex-col gap-3 lg:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">{t("searchLabel")}</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input name="q" defaultValue={q} maxLength={200} enterKeyHint="search" placeholder={t("searchPlaceholder")}
              className="h-12 w-full rounded-xl border border-input/40 bg-background pl-11 pr-4 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
          </label>
          <div className="grid grid-cols-2 gap-3 lg:flex">
            <label className="lg:w-56">
              <span className="sr-only">{t("domainLabel")}</span>
              <select name="domain" defaultValue={domain}
                className="h-12 w-full rounded-xl border border-input/40 bg-background px-3 text-sm outline-none focus:border-primary">
                <option value="">{t("allDomains")}</option>
                {DOMAINS.map((d) => <option key={d} value={d}>{domains[d]}</option>)}
              </select>
            </label>
            <label className="lg:w-40">
              <span className="sr-only">{t("cityLabel")}</span>
              <input name="city" defaultValue={city} maxLength={100} placeholder={t("cityPlaceholder")}
                className="h-12 w-full rounded-xl border border-input/40 bg-background px-3 text-sm outline-none focus:border-primary" />
            </label>
          </div>
          <button type="submit" className={cn(buttonVariants(), "h-12 px-6 text-base")}>{t("search")}</button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">{t("lookingFor")}</span>
          {[null, ...LOOKING].map((v) => {
            const active = (v ?? "") === looking;
            return (
              <Link key={v ?? "all"} href={link({ looking_for: v })} aria-current={active ? "true" : undefined}
                className={cn("inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium transition",
                  active ? "border-primary bg-primary-soft text-primary" : "bg-card hover:border-primary/40")}>
                {v ? short[v] : t("all")}
              </Link>
            );
          })}
          {filtering && <Link href="/company/cvs" className="ml-auto text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">{t("clear")}</Link>}
        </div>
      </form>

      {!parsed.ok && <Notice kind="warning" title={t("invalid")} />}
      {failed && <Notice kind="error" title={t("failed")} />}
      {result?.degraded && <Notice kind="info" title={t("degraded")} />}

      {result && result.results.length === 0 && (
        <EmptyState icon={SearchX} title={filtering ? t("noResults") : t("noneYet")} text={filtering ? t("noResultsHint") : t("noneYetHint")}
          action={filtering ? <Link href="/company/cvs" className={buttonVariants({ variant: "outline" })}>{t("clear")}</Link> : undefined} />
      )}

      {result && result.results.length > 0 && (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {result.results.map((card) => (
              <li key={card.public_id}>
                <CandidateCard card={card} labels={{
                  lookingFor: card.looking_for ? short[card.looking_for] ?? opportunities[card.looking_for] : null,
                  domain: card.domain ? domains[card.domain] : null,
                  open: t("open"), noName: t("noName"), more: (n) => t("more", { count: n }),
                }} />
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <nav aria-label={t("pagination")} className="flex items-center justify-center gap-3">
              {page > 1 ? <Link href={pageLink(page - 1)} className={buttonVariants({ variant: "outline" })}>{t("previous")}</Link> : <span />}
              <span className="text-sm text-muted-foreground">{t("pageOf", { page, pages })}</span>
              {page < pages ? <Link href={pageLink(page + 1)} className={buttonVariants({ variant: "outline" })}>{t("next")}</Link> : <span />}
            </nav>
          )}
        </>
      )}
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className="space-y-6" aria-busy>
      <div className="h-10 w-64 animate-pulse rounded-lg bg-muted" />
      <div className="h-32 animate-pulse rounded-2xl bg-card" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-64 animate-pulse rounded-2xl bg-card" />)}</div>
    </div>
  );
}
