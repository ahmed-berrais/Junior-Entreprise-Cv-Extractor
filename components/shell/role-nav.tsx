"use client";
// The navigation for the logged-in role: inline in the header on laptops; on phones a bottom tab
// bar (≤ 4 items) or a scrolling row (admin). Highlights where you are.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  BadgeCheck, Building2, ClipboardList, DoorOpen, FileUser, Gauge, House, LifeBuoy,
  ScanLine, Store, UserRound, UsersRound, Workflow, UserPlus, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import type { Role } from "@/lib/access";
import { isActive, navFor, usesTabBar, type NavIcon } from "./nav";

const ICONS: Record<NavIcon, LucideIcon> = {
  home: House, profile: UserRound, help: LifeBuoy, cvs: FileUser, scan: ScanLine, company: Store,
  overview: Gauge, companies: Building2, candidates: UsersRound, jobs: Workflow,
  attendance: BadgeCheck, reception: ClipboardList, door: DoorOpen, guests: UserPlus,
};

export function DesktopNav({ role }: { role: Role }) {
  const t = useTranslations("shell.nav");
  const path = usePathname() ?? "";
  // Seven admin destinations don't fit beside the brand: the admin's nav is the row under the header.
  if (!usesTabBar(role)) return null;
  return (
    <nav aria-label={t("label")} className="hidden items-center gap-1 md:flex">
      {navFor[role].map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(item, path);
        return (
          <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors",
              active ? "bg-primary-soft text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}>
            <Icon className="size-4" aria-hidden />
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileNav({ role }: { role: Role }) {
  const t = useTranslations("shell.nav");
  const path = usePathname() ?? "";
  const items = navFor[role];

  if (!usesTabBar(role)) {
    return (
      <nav aria-label={t("label")} className="no-print border-b bg-card">
        <div className="mx-auto flex w-full max-w-6xl gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none] sm:px-6">
          {items.map((item) => {
            const Icon = ICONS[item.icon];
            const active = isActive(item, path);
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium",
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                )}>
                <Icon className="size-4" aria-hidden />
                {t(item.label)}
              </Link>
            );
          })}
        </div>
      </nav>
    );
  }

  return (
    <>
      {/* data-tabbar: globals.css pads the bottom of the page by the bar's height when it exists,
          so the end of every page stays above it. */}
      <nav aria-label={t("label")} data-tabbar
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
          {items.map((item) => {
            const Icon = ICONS[item.icon];
            const active = isActive(item, path);
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  active ? "text-primary" : "text-muted-foreground",
                )}>
                <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors", active && "bg-primary-soft")}>
                  <Icon className="size-5" aria-hidden />
                </span>
                {t(item.label)}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
