export type Role = "candidate" | "company" | "admin" | "receptionist";
export const homeFor: Record<Role, string> = { candidate: "/candidate", company: "/company/cvs", admin: "/admin", receptionist: "/reception" };
export const loginFor: Record<Role, string> = { candidate: "/candidate/login", company: "/company/login", admin: "/admin/login", receptionist: "/reception/login" };
export function asRole(value: unknown): Role | null {
  return value === "candidate" || value === "company" || value === "admin" || value === "receptionist" ? value : null;
}
const within = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);
export function requiredRole(path: string): Role | null {
  if (["/candidate/login", "/candidate/signup", "/candidate/forgot-password", "/candidate/reset-password", "/company/login", "/admin/login", "/reception/login", "/api/candidate/auth", "/api/company/auth", "/api/admin/auth", "/api/reception/auth"].includes(path)) return null;
  if (within(path, "/admin") || within(path, "/api/admin")) return "admin";
  if (within(path, "/reception") || within(path, "/api/reception")) return "receptionist";
  if (within(path, "/company") || within(path, "/api/company") || within(path, "/p")) return "company";
  if (within(path, "/candidate") || within(path, "/api/candidate") || within(path, "/api/cv") || within(path, "/api/profile")) return "candidate";
  return null;
}
// Admin CV inspection does not grant access to company settings or company APIs.
// The admin may also run the door scanner (own build, 02-11): a receptionist is a narrower admin.
export function canAccess(path: string, role: Role | null): boolean {
  const required = requiredRole(path);
  if (!required) return true;
  if (role === required) return true;
  return role === "admin" && (within(path, "/p") || within(path, "/company/cvs") || within(path, "/reception") || within(path, "/api/reception"));
}
export function pageRedirect(path: string, role: Role | null): string | null {
  const required = requiredRole(path);
  if (required && !canAccess(path, role)) return role ? homeFor[role] : loginFor[required];
  if (role && Object.values(loginFor).includes(path)) return homeFor[role];
  return null;
}
