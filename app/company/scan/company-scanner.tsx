"use client";
// S3-01 · The company scanner: a candidate shows their QR, the profile opens.
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { QrScanner } from "@/components/scan/qr-scanner";
import { Notice } from "@/components/kit/notice";
import { publicIdFromScan } from "@/lib/reception";

export function CompanyScanner() {
  const t = useTranslations("scan");
  const router = useRouter();
  const [wrong, setWrong] = useState(false);
  const [opening, setOpening] = useState(false);

  const onCode = useCallback(async (text: string) => {
    const id = publicIdFromScan(text);
    if (!id) { setWrong(true); return "continue" as const; }
    setWrong(false); setOpening(true);
    router.push(`/p/${id}`);
    return "stop" as const;
  }, [router]);

  return (
    <div className="space-y-4">
      <QrScanner onCode={onCode} busy={opening} labels={{
        start: t("start"), denied: t("denied"), deniedHint: t("deniedHint"), noCamera: t("noCamera"), failed: t("failed"), aim: t("aim"),
      }} />
      <div aria-live="polite">
        {opening && <Notice kind="success" title={t("opening")} />}
        {wrong && <Notice kind="warning" title={t("notCandidate")}>{t("notCandidateHint")}</Notice>}
      </div>
    </div>
  );
}
