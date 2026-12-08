// Own build · /faq — Aya's student FAQ (S2-29), with Q4 and Q7 matched to this platform:
// extraction on Vertex, only the professional part of a profile on the free service, and a QR code
// shown on the platform instead of downloaded. Native <details>: works with no JavaScript.
import { Suspense } from "react";
import { getMessages, getTranslations } from "next-intl/server";
import { ChevronDown } from "lucide-react";
import { PageContainer } from "@/components/site/page-container";
import { PageHeader } from "@/components/kit/page-header";

export default function FaqPage() {
  return <PageContainer className="max-w-3xl"><Suspense fallback={null}><Content /></Suspense></PageContainer>;
}

async function Content() {
  const [t, m] = await Promise.all([getTranslations("faq"), getMessages()]);
  const items = m.faq.items as { q: string; a: string }[];
  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("intro")} />
      <div className="divide-y overflow-hidden rounded-2xl border bg-card">
        {items.map((it, i) => (
          <details key={i} className="group" open={i === 0}>
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-medium hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
              {it.q}<ChevronDown className="size-5 shrink-0 text-muted-foreground transition group-open:rotate-180" aria-hidden />
            </summary>
            <p className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">{it.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
