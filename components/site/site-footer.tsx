// The bar at the bottom of every page (added once in app/layout.tsx).
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export async function SiteFooter() {
  const t = await getTranslations("site");
  return (
    <footer className="no-print border-t bg-card">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          <span className="font-medium text-foreground">{t("clubName")}</span> · {t("footerNote")}
        </p>
        <nav aria-label={t("footerNav")} className="flex flex-wrap gap-x-5 gap-y-2">
          {([["/help/students", "studentGuide"], ["/help/companies", "companyGuide"], ["/faq", "faq"], ["/privacy", "privacy"]] as const).map(([href, key]) => (
            <Link key={href} href={href} className="underline-offset-4 hover:text-foreground hover:underline">{t(key)}</Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
