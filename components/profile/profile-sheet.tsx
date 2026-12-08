// The profile as a recruiter reads it (S2-02 screen 4): who, what they're looking for, how to
// reach them, then the CV in the order a recruiter scans it. Server-rendered: no profile data
// travels to the browser as props. Also the print layout behind "Download PDF".
import { getLocale, getMessages } from "next-intl/server";
import { BriefcaseBusiness, GraduationCap, Globe, Mail, MapPin, Phone } from "lucide-react";
import type { CandidateProfile } from "@/lib/profile/schema.gen";
import { Chip } from "@/components/kit/chip";
import { Surface } from "@/components/kit/surface";

type Messages = Awaited<ReturnType<typeof getMessages>>;

// "2025-07" -> "Jul 2025", "2025" -> "2025". Dates in the schema are YYYY or YYYY-MM.
function formatDate(value: string | null | undefined, locale: string) {
  if (!value) return null;
  const [y, m] = value.split("-").map(Number);
  if (!m) return String(y);
  return new Intl.DateTimeFormat(locale, { month: "short", year: "numeric" }).format(new Date(Date.UTC(y, m - 1, 1)));
}

function period(start: string | null | undefined, end: string | null | undefined, current: boolean, locale: string, present: string) {
  const from = formatDate(start, locale);
  const to = current ? present : formatDate(end, locale);
  if (from && to) return `${from} – ${to}`;
  return from ?? to ?? null;
}

export async function ProfileSheet({ profile: p, lookingFor, actions, badges }: {
  profile: CandidateProfile;
  lookingFor: "pfe" | "internship" | "job" | null;
  actions?: React.ReactNode;
  badges?: React.ReactNode;
}) {
  const [m, locale] = await Promise.all([getMessages(), getLocale()]);
  const t = (m as Messages).profileSheet;
  const review = (m as Messages).review;
  const options = (m as Messages).reviewSections.options;
  const opportunities = (m as Messages).myProfile.opportunities;
  const b = p.basics;
  const school = p.education[0];

  const skillGroups = (["technical", "tool", "soft"] as const)
    .map((category) => ({ category, skills: p.skills.filter((s) => s.category === category) }))
    .filter((g) => g.skills.length > 0);

  return (
    <article className="space-y-5">
      <Surface className="print-plain">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {lookingFor && <Chip tone="primary">{opportunities[lookingFor]}</Chip>}
              <Chip tone="outline">{review.domains[p.classification.domain]}</Chip>
              {badges}
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{b.name ?? t.noName}</h1>
            {b.headline && <p className="text-base text-foreground/90 sm:text-lg">{b.headline}</p>}
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {school && <span className="inline-flex items-center gap-1.5"><GraduationCap className="size-4" aria-hidden />{school.institution}</span>}
              {(b.city || b.country) && <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" aria-hidden />{[b.city, b.country].filter(Boolean).join(", ")}</span>}
              {p.availability && <span className="inline-flex items-center gap-1.5"><BriefcaseBusiness className="size-4" aria-hidden />{p.availability}</span>}
            </p>
          </div>
          {actions && <div className="no-print flex shrink-0 flex-wrap gap-2">{actions}</div>}
        </div>

        {(b.email || b.phone || b.links.length > 0) && (
          <div className="mt-5 flex flex-wrap gap-2 border-t pt-5">
            {b.email && <ContactLink href={`mailto:${b.email}`} icon={<Mail className="size-4" aria-hidden />} label={b.email} />}
            {b.phone && <ContactLink href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} icon={<Phone className="size-4" aria-hidden />} label={b.phone} />}
            {b.links.filter((l) => /^https?:\/\//i.test(l.url)).map((l, i) => (
              <ContactLink key={i} href={l.url} external icon={<Globe className="size-4" aria-hidden />} label={l.label} />
            ))}
          </div>
        )}
      </Surface>

      {b.summary && (
        <Surface title={t.about} className="print-plain">
          <p className="whitespace-pre-wrap leading-relaxed text-foreground/90">{b.summary}</p>
        </Surface>
      )}

      {skillGroups.length > 0 && (
        <Surface title={t.skills} className="print-plain">
          <div className="space-y-4">
            {skillGroups.map((g) => (
              <div key={g.category}>
                <p className="mb-2 text-sm font-medium text-muted-foreground">{t.skillGroups[g.category]}</p>
                <ul className="flex flex-wrap gap-2">
                  {g.skills.map((s, i) => <li key={i}><Chip tone={g.category === "soft" ? "neutral" : "primary"} className="px-3 py-1 text-sm">{s.name}</Chip></li>)}
                </ul>
              </div>
            ))}
          </div>
        </Surface>
      )}

      {p.experience.length > 0 && (
        <Surface title={t.experience} className="print-plain">
          <Timeline items={p.experience.map((e) => ({
            title: e.position,
            org: [e.company, e.location].filter(Boolean).join(" · "),
            tag: options[e.type],
            when: period(e.start_date, e.end_date, e.current, locale, t.present),
            text: e.description,
            tags: e.technologies,
          }))} />
        </Surface>
      )}

      {p.projects.length > 0 && (
        <Surface title={t.projects} className="print-plain">
          <div className="grid gap-3 sm:grid-cols-2">
            {p.projects.map((pr, i) => (
              <div key={i} className="rounded-xl border p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">{pr.name}</p>
                  {pr.date && <span className="shrink-0 text-xs text-muted-foreground">{formatDate(pr.date, locale)}</span>}
                </div>
                {pr.description && <p className="mt-1 text-sm text-muted-foreground">{pr.description}</p>}
                {pr.technologies.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{pr.technologies.map((x, j) => <Chip key={j}>{x}</Chip>)}</div>}
                {pr.url && /^https?:\/\//i.test(pr.url) && <a href={pr.url} target="_blank" rel="noreferrer" className="mt-2 inline-block break-all text-sm font-medium text-primary hover:underline">{pr.url}</a>}
              </div>
            ))}
          </div>
        </Surface>
      )}

      {p.education.length > 0 && (
        <Surface title={t.education} className="print-plain">
          <Timeline items={p.education.map((e) => ({
            title: [e.degree, e.field].filter(Boolean).join(" · ") || e.institution,
            org: e.degree || e.field ? e.institution : null,
            when: period(e.start_date, e.end_date, e.current, locale, t.present),
            text: e.grade,
          }))} />
        </Surface>
      )}

      {(p.languages.length > 0 || p.certifications.length > 0) && (
        <div className="grid gap-5 lg:grid-cols-2">
          {p.languages.length > 0 && (
            <Surface title={t.languages} className="print-plain">
              <ul className="grid gap-2 sm:grid-cols-2">
                {p.languages.map((l, i) => (
                  <li key={i} className="rounded-xl bg-muted/60 px-4 py-3">
                    <p className="font-medium">{l.name}</p>
                    {l.level && <p className="text-sm text-muted-foreground">{options[l.level]}</p>}
                  </li>
                ))}
              </ul>
            </Surface>
          )}
          {p.certifications.length > 0 && (
            <Surface title={t.certifications} className="print-plain">
              <ul className="space-y-2">
                {p.certifications.map((c, i) => (
                  <li key={i} className="flex items-start justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3">
                    <span><span className="font-medium">{c.name}</span>{c.issuer && <span className="block text-sm text-muted-foreground">{c.issuer}</span>}</span>
                    {c.date && <span className="shrink-0 text-xs text-muted-foreground">{formatDate(c.date, locale)}</span>}
                  </li>
                ))}
              </ul>
            </Surface>
          )}
        </div>
      )}
    </article>
  );
}

function ContactLink({ href, icon, label, external }: { href: string; icon: React.ReactNode; label: string; external?: boolean }) {
  return (
    <a href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium hover:border-primary/50 hover:text-primary">
      {icon}<span className="truncate">{label}</span>
    </a>
  );
}

function Timeline({ items }: { items: { title: string; org?: string | null; tag?: string; when: string | null; text?: string | null; tags?: string[] }[] }) {
  return (
    <ol className="relative space-y-5 border-l-2 border-primary-soft pl-5">
      {items.map((it, i) => (
        <li key={i} className="relative">
          <span aria-hidden className="absolute -left-[27px] top-1.5 size-3 rounded-full border-2 border-card bg-primary" />
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <p className="font-semibold">{it.title}</p>
            {it.when && <span className="shrink-0 text-sm text-muted-foreground">{it.when}</span>}
          </div>
          {(it.org || it.tag) && (
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm font-medium text-primary">
              {it.org}{it.tag && <Chip tone="neutral">{it.tag}</Chip>}
            </p>
          )}
          {it.text && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">{it.text}</p>}
          {it.tags && it.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{it.tags.map((x, j) => <Chip key={j}>{x}</Chip>)}</div>}
        </li>
      ))}
    </ol>
  );
}
