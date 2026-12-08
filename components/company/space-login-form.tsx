"use client";
import { useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageContainer } from "@/components/site/page-container";
import { BrandMark } from "@/components/shell/brand-mark";
import { homeFor } from "@/lib/access";
import { normalizeAccessCode } from "@/lib/company-login";

// The login API of each space. Receptionists log in like companies: email + access code.
const API = { company: "/api/company/auth", admin: "/api/admin/auth", receptionist: "/api/reception/auth" } as const;
type SpaceRole = keyof typeof API;

export function SpaceLoginForm({ role }: { role: SpaceRole }) {
  const t = useTranslations("spaceLogin");
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState(params.get("error") === "disabled" ? "disabled" : "");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = new FormData(event.currentTarget);
    lock.current = true; setBusy(true); setError("");
    try {
      const password = role === "admin" ? form.get("password") : normalizeAccessCode(form.get("password"));
      const response = await fetch(API[role], { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: form.get("email"), password }), signal: AbortSignal.timeout(30_000) });
      const result = await response.json();
      if (!response.ok) { setError(["disabled", "invalidCredentials", "rateLimit"].includes(result.error) ? result.error : "failed"); return; }
      if (result.redirect !== homeFor[role]) { setError("failed"); return; }
      router.replace(result.redirect); router.refresh();
    } catch { setError("failed"); }
    finally { lock.current = false; setBusy(false); }
  }
  const usesCode = role !== "admin";
  return (
    <PageContainer className="max-w-md justify-center">
      <div className="rounded-2xl border bg-card p-6 shadow-[0_8px_30px_rgba(20,27,45,0.06)] sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <BrandMark className="size-11" />
          <div className="leading-tight"><p className="font-heading font-bold">{t("brand")}</p><p className="text-sm text-muted-foreground">{t("brandSub")}</p></div>
        </div>
        <h1 className="font-heading text-2xl font-bold">{t(role)}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t(`intro.${role}`)}</p>
        <form onSubmit={submit} className="mt-6 space-y-5" aria-busy={busy}>
          <div className="grid gap-2"><Label htmlFor="email">{t("email")}</Label><Input id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" maxLength={254} required disabled={busy} className="h-11" /></div>
          <div className="grid gap-2"><Label htmlFor="password">{t(usesCode ? "code" : "password")}</Label><Input id="password" name="password" type="password" autoComplete="current-password" autoCapitalize="none" spellCheck={false} maxLength={256} required disabled={busy} className="h-11 font-mono tracking-wider" /></div>
          {error && <p role="alert" className="rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive">{t(`errors.${error as "failed"}`)}</p>}
          <Button type="submit" className="min-h-12 w-full text-base" disabled={busy}>{t(busy ? "working" : "submit")}</Button>
          {usesCode && <p className="border-t pt-4 text-sm text-muted-foreground">{t("noCode")}</p>}
        </form>
      </div>
    </PageContainer>
  );
}
