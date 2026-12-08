// S3-01 · /company/scan — Mayssam's guide step 4: point the camera at the student's QR code.
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageContainer } from "@/components/site/page-container";
import { PageHeader } from "@/components/kit/page-header";
import { Notice } from "@/components/kit/notice";
import { CompanyScanner } from "./company-scanner";

export default function ScanPage() {
  return (
    <PageContainer className="max-w-xl">
      <Suspense fallback={null}><Content /></Suspense>
    </PageContainer>
  );
}

async function Content() {
  const t = await getTranslations("scan");
  return (
    <div className="space-y-5">
      <PageHeader title={t("title")} description={t("intro")} />
      <CompanyScanner />
      <Notice kind="info" title={t("tipTitle")}>{t("tip")}</Notice>
    </div>
  );
}
