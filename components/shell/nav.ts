// What each role sees in the navigation. One list per role, read by the header (laptops) and
// the bottom tab bar (phones). Labels live in messages/ under shell.nav (rule 7).
import type { Role } from "@/lib/access";

export type NavIcon =
  | "home" | "profile" | "help" | "cvs" | "scan" | "company"
  | "overview" | "companies" | "candidates" | "jobs" | "attendance" | "reception" | "door" | "guests";

// Must be a key of shell.nav in messages/: a typo fails the build instead of showing a raw key.
export type NavLabel =
  | "home" | "profile" | "help" | "cvs" | "scan" | "myCompany"
  | "overview" | "companies" | "candidates" | "jobs" | "attendance" | "receptionists" | "door" | "guests";

export type NavItem = { href: string; label: NavLabel; icon: NavIcon; exact?: boolean };

export const navFor: Record<Role, NavItem[]> = {
  candidate: [
    { href: "/candidate", label: "home", icon: "home", exact: true },
    { href: "/candidate/profile", label: "profile", icon: "profile" },
    { href: "/help/students", label: "help", icon: "help" },
  ],
  company: [
    { href: "/company/cvs", label: "cvs", icon: "cvs" },
    { href: "/company/scan", label: "scan", icon: "scan" },
    { href: "/company/my-company", label: "myCompany", icon: "company" },
    { href: "/help/companies", label: "help", icon: "help" },
  ],
  admin: [
    { href: "/admin", label: "overview", icon: "overview", exact: true },
    { href: "/admin/companies", label: "companies", icon: "companies" },
    { href: "/admin/candidates", label: "candidates", icon: "candidates" },
    { href: "/admin/jobs", label: "jobs", icon: "jobs" },
    { href: "/admin/attendance", label: "attendance", icon: "attendance" },
    { href: "/admin/guests", label: "guests", icon: "guests" },
    { href: "/admin/receptionists", label: "receptionists", icon: "reception" },
    { href: "/company/cvs", label: "cvs", icon: "cvs" },
  ],
  receptionist: [
    { href: "/reception", label: "door", icon: "door", exact: true },
  ],
};

// Phones get a bottom tab bar (thumb reach at a busy booth) when a role has few destinations.
// The admin has eight: a scrolling row under the header suits that better.
export const usesTabBar = (role: Role) => navFor[role].length <= 4;

export const isActive = (item: NavItem, path: string) =>
  item.exact ? path === item.href : path === item.href || path.startsWith(`${item.href}/`);
