"use client";
// "I don't have a CV yet" (Ahmed, 02-11): the same review form, started empty, no file, no AI.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { PencilLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

const CHOICES = ["pfe", "internship", "job"] as const;

export function NoCvCard() {
  const t = useTranslations("noCv");
  const router = useRouter();
  const [looking, setLooking] = useState<(typeof CHOICES)[number] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    if (!looking || busy) return;
    setBusy(true); setError(null);
    try {
      const r = await fetch("/api/profile/start-blank", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ looking_for: looking }), signal: AbortSignal.timeout(20_000) });
      const b = await r.json().catch(() => ({}));
      if (r.ok || b.error === "draft_exists") { router.push(b.redirect ?? "/candidate/review"); return; }
      setError(b.error === "already_approved" ? t("alreadyApproved") : b.error === "extraction_running" ? t("running") : t("failed"));
    } catch { setError(t("failed")); }
    setBusy(false);
  }

  return (
    <section className="rounded-2xl border border-dashed bg-card p-5 sm:p-6" aria-labelledby="no-cv">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent/20 text-[#6B4E00]"><PencilLine className="size-5" aria-hidden /></span>
        <div><h2 id="no-cv" className="font-heading text-lg font-semibold">{t("title")}</h2><p className="text-sm text-muted-foreground">{t("text")}</p></div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label={t("lookingFor")}>
        {CHOICES.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={looking === c} onClick={() => setLooking(c)}
            className={cn("min-h-11 rounded-full border px-4 text-sm font-medium transition", looking === c ? "border-primary bg-primary-soft text-primary" : "bg-card hover:border-primary/40")}>
            {t(`choices.${c}`)}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive">{error}</p>}
      <Button type="button" variant="outline" disabled={!looking || busy} onClick={() => void start()} className="mt-4 min-h-11 w-full sm:w-auto">
        {busy ? t("working") : t("start")}
      </Button>
    </section>
  );
}
