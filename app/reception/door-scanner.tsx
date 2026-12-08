"use client";
// Own build (02-11) · The door: scan a student's QR, they are marked present. One big answer a
// volunteer can read at arm's length, then ready for the next person by itself.
import { useCallback, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CircleAlert, CircleCheckBig, Clock3, RotateCcw } from "lucide-react";
import { QrScanner } from "@/components/scan/qr-scanner";
import { Button } from "@/components/ui/button";

type Result =
  | { kind: "checked_in" | "already"; name: string | null; at: string }
  | { kind: "unknown" | "failed" | "offline" };

const SHOW_MS = 3500; // how long an answer stays before the scanner is ready again

export function DoorScanner() {
  const t = useTranslations("door");
  const locale = useLocale();
  const [result, setResult] = useState<Result | null>(null);
  const [count, setCount] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const time = (iso: string) => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Tunis" }).format(new Date(iso));

  const clear = useCallback(() => { if (timer.current) clearTimeout(timer.current); setResult(null); }, []);

  const onCode = useCallback(async (code: string) => {
    let next: Result;
    try {
      const res = await fetch("/api/reception/check-in", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }), signal: AbortSignal.timeout(15_000),
      });
      const body = await res.json().catch(() => ({}));
      if ((res.status === 200) && (body.status === "checked_in" || body.status === "already")) {
        next = { kind: body.status, name: body.name ?? null, at: body.checked_in_at };
      } else if (res.status === 404 || res.status === 400 || body.status === "unknown") {
        next = { kind: "unknown" };
      } else next = { kind: "failed" };
    } catch { next = { kind: "offline" }; }

    if (next.kind === "checked_in") { setCount((c) => c + 1); navigator.vibrate?.(120); }
    else if (next.kind !== "already") navigator.vibrate?.([80, 60, 80]);
    setResult(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setResult(null), SHOW_MS);
    return "continue" as const;
  }, []);

  return (
    <div className="space-y-4">
      <div className="relative">
        <QrScanner onCode={onCode} busy={Boolean(result)} labels={{
          start: t("start"), denied: t("denied"), deniedHint: t("deniedHint"), noCamera: t("noCamera"), failed: t("cameraFailed"), aim: t("aim"),
        }} />
        {result && (
          <button type="button" onClick={clear} aria-live="assertive"
            className={`absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl p-6 text-center text-white ${
              result.kind === "checked_in" ? "bg-success" : result.kind === "already" ? "bg-warning" : "bg-destructive"}`}>
            {result.kind === "checked_in" && <>
              <CircleCheckBig className="size-20" aria-hidden />
              <span className="text-sm font-semibold uppercase tracking-widest opacity-90">{t("welcome")}</span>
              <span className="font-heading text-3xl font-bold leading-tight">{result.name ?? t("noName")}</span>
              <span className="text-base opacity-90">{t("checkedInAt", { time: time(result.at) })}</span>
            </>}
            {result.kind === "already" && <>
              <Clock3 className="size-20" aria-hidden />
              <span className="text-sm font-semibold uppercase tracking-widest opacity-90">{t("alreadyTitle")}</span>
              <span className="font-heading text-3xl font-bold leading-tight">{result.name ?? t("noName")}</span>
              <span className="text-base opacity-90">{t("alreadyAt", { time: time(result.at) })}</span>
            </>}
            {(result.kind === "unknown" || result.kind === "failed" || result.kind === "offline") && <>
              <CircleAlert className="size-20" aria-hidden />
              <span className="font-heading text-2xl font-bold">{t(`${result.kind}Title`)}</span>
              <span className="max-w-xs text-base opacity-90">{t(`${result.kind}Hint`)}</span>
            </>}
            <span className="mt-2 inline-flex items-center gap-1.5 text-sm opacity-80"><RotateCcw className="size-4" aria-hidden />{t("tapNext")}</span>
          </button>
        )}
      </div>
      <div className="flex items-center justify-between rounded-2xl border bg-card px-5 py-4">
        <span className="text-sm text-muted-foreground">{t("thisSession")}</span>
        <span className="font-heading text-2xl font-bold tabular-nums text-success">{count}</span>
      </div>
      {result && <Button type="button" variant="outline" onClick={clear} className="min-h-12 w-full text-base">{t("next")}</Button>}
    </div>
  );
}
