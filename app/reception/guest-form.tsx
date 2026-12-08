"use client";
// Own build (08-12) · The door's guest form: first name, last name, phone, why they came, and how
// they heard of the fair (a fixed list). Saved for the club only (POST /api/reception/guests).
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { CircleCheckBig, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/kit/notice";
import { Surface } from "@/components/kit/surface";
import { HEARD_FROM } from "@/lib/guests";

const field = "h-12 w-full rounded-xl border border-input/40 bg-background px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export function GuestForm() {
  const t = useTranslations("guests");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/reception/guests", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000),
      });
      if (res.status === 201) { setSaved(`${body.first_name} ${body.last_name}`); form.reset(); navigator.vibrate?.(120); }
      else setError(res.status === 400 ? t("invalid") : t("failed"));
    } catch { setError(t("offline")); }
    finally { setBusy(false); }
  }

  if (saved) {
    return (
      <div className="space-y-4">
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-success p-8 text-center text-white">
          <CircleCheckBig className="size-16" aria-hidden />
          <span className="text-sm font-semibold uppercase tracking-widest opacity-90">{t("savedTitle")}</span>
          <span className="font-heading text-2xl font-bold">{saved}</span>
        </div>
        <Button type="button" onClick={() => setSaved(null)} className="min-h-12 w-full gap-2 text-base"><UserPlus className="size-4" aria-hidden />{t("another")}</Button>
      </div>
    );
  }

  return (
    <Surface title={t("title")}>
      <form onSubmit={submit} className="grid gap-4">
        {error && <Notice kind="error" title={error} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5"><span className="text-sm font-medium">{t("firstName")}</span><input name="first_name" required maxLength={80} autoComplete="off" className={field} /></label>
          <label className="grid gap-1.5"><span className="text-sm font-medium">{t("lastName")}</span><input name="last_name" required maxLength={80} autoComplete="off" className={field} /></label>
        </div>
        <label className="grid gap-1.5"><span className="text-sm font-medium">{t("phone")}</span><input name="phone" type="tel" inputMode="tel" required minLength={6} maxLength={30} pattern="[+0-9 ()./\-]+" autoComplete="off" className={field} /></label>
        <label className="grid gap-1.5"><span className="text-sm font-medium">{t("goal")}</span>
          <textarea name="goal" required maxLength={500} rows={3} placeholder={t("goalHint")} className="w-full rounded-xl border border-input/40 bg-background px-3 py-2 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
        </label>
        <label className="grid gap-1.5"><span className="text-sm font-medium">{t("heardFrom")}</span>
          <select name="heard_from" required defaultValue="" className={field}>
            <option value="" disabled>{t("choose")}</option>
            {HEARD_FROM.map((v) => <option key={v} value={v}>{t(`heard.${v}`)}</option>)}
          </select>
        </label>
        <Button type="submit" disabled={busy} className="min-h-12 gap-2 text-base"><UserPlus className="size-4" aria-hidden />{busy ? t("saving") : t("save")}</Button>
        <p className="text-xs text-muted-foreground">{t("privacy")}</p>
      </form>
    </Surface>
  );
}
