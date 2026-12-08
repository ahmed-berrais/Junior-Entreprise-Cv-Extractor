// Own build · /help/companies — Mayssam's company guide (S2-19 v3), word for word, public.
// The duty phone number is shown to logged-in companies and the admin only: on a public page it
// would be scraped. Everyone sees the club email.
import Link from "next/link";
import { Suspense } from "react";
import { getMessages, getTranslations } from "next-intl/server";
import { Phone, Mail } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { PageContainer } from "@/components/site/page-container";
import { PageHeader } from "@/components/kit/page-header";
import { Surface } from "@/components/kit/surface";
import { buttonVariants } from "@/components/ui/button";

export default function CompaniesHelp() {
  return <PageContainer className="max-w-3xl"><Suspense fallback={null}><Content /></Suspense></PageContainer>;
}

async function Content() {
  const [t, m, user] = await Promise.all([getTranslations("help.companies"), getMessages(), getCurrentUser()]);
  const sections = m.help.companies.sections as { title: string; steps: string[] }[];
  const insider = user?.role === "company" || user?.role === "admin";
  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("intro")} actions={!user ? <Link href="/company/login" className={buttonVariants({ className: "min-h-11" })}>{t("login")}</Link> : undefined} />
      <div className="grid gap-4 sm:grid-cols-2">
        {sections.map((s, i) => (
          <Surface key={i} title={<span className="flex items-center gap-3"><span className="flex size-8 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">{i + 1}</span>{s.title}</span>}>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-foreground/85">{s.steps.map((step, j) => <li key={j}>{step}</li>)}</ol>
          </Surface>
        ))}
      </div>
      <Surface title={t("helpTitle")}>
        <div className="space-y-2 text-sm">
          {insider && <p className="flex items-start gap-2 font-medium"><Phone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{t("helpPhone")}</p>}
          <p className="flex items-start gap-2 text-muted-foreground"><Mail className="mt-0.5 size-4 shrink-0" aria-hidden />{t("helpEmail")}</p>
        </div>
      </Surface>
    </div>
  );
}
