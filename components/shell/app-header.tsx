// The bar at the top of every page (once, in app/layout.tsx): the brand, the logged-in role's
// navigation, the language and the account menu. Reading the user happens inside <Suspense>
// (rule 11); the brand and the language switch render without waiting for it.
import Link from "next/link";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/auth";
import { homeFor } from "@/lib/access";
import { LanguageSwitch } from "@/components/site/language-switch";
import { UserMenu } from "@/components/site/user-menu";
import { DesktopNav, MobileNav } from "./role-nav";
import { BrandMark } from "./brand-mark";

export { BrandMark };

export async function AppHeader() {
  const t = await getTranslations("shell");
  return (
    <Suspense fallback={<HeaderFrame brandHref="/" title={t("appName")} subtitle={t("brandSub")} />}>
      <HeaderWithUser />
    </Suspense>
  );
}

async function HeaderWithUser() {
  const t = await getTranslations("shell");
  const user = await getCurrentUser();
  const role = user?.role ?? null;
  return (
    <>
      <HeaderFrame
        brandHref={role ? homeFor[role] : "/"}
        title={t("appName")}
        subtitle={t("brandSub")}
        nav={role ? <DesktopNav role={role} /> : null}
        account={user ? <UserMenu email={user.email} role={user.role} /> : null}
      />
      {role && <MobileNav role={role} />}
    </>
  );
}

function HeaderFrame({ brandHref, title, subtitle, nav, account }: {
  brandHref: string; title: string; subtitle: string; nav?: React.ReactNode; account?: React.ReactNode;
}) {
  return (
    <header className="no-print sticky top-0 z-20 border-b bg-card/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href={brandHref} className="flex min-w-0 items-center gap-3">
          <BrandMark />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate font-heading text-base font-bold">{title}</span>
            <span className="truncate text-xs text-muted-foreground">{subtitle}</span>
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-2">
          {nav}
          <LanguageSwitch />
          {account}
        </div>
      </div>
    </header>
  );
}
