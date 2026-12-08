// Own build · /help/students — the student guide, public. Texts: messages/ help.students (rule 7).
import Link from "next/link";
import { Suspense } from "react";
import { getMessages, getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/site/page-container";
import { PageHeader } from "@/components/kit/page-header";
import { Surface } from "@/components/kit/surface";
import { buttonVariants } from "@/components/ui/button";

export default function StudentsHelp() {
  return <PageContainer className="max-w-3xl"><Suspense fallback={null}><Content /></Suspense></PageContainer>;
}

async function Content() {
  const [t, m] = await Promise.all([getTranslations("help.students"), getMessages()]);
  const steps = m.help.students.steps as { title: string; text: string }[];
  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("intro")} />
      <ol className="space-y-3">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-4 rounded-2xl border bg-card p-5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent font-heading font-bold text-accent-foreground">{i + 1}</span>
            <div><h2 className="font-heading font-semibold">{s.title}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.text}</p></div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Link href="/candidate/upload" className={buttonVariants({ className: "min-h-11" })}>{t("cta")}</Link>
        <Link href="/faq" className={buttonVariants({ variant: "outline", className: "min-h-11" })}>{t("faq")}</Link>
      </div>
      <Surface title={t("contactTitle")}><p className="text-sm text-muted-foreground">{t("contact")}</p></Surface>
    </div>
  );
}
