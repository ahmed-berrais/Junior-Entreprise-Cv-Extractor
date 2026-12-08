// Own build (02-11) · /reception — the door scanner. Receptionists and the admin (proxy.ts).
// Students only: check_in() resolves candidate profiles and nothing else. 08-12: the volunteer
// picks "scan" or "add a guest" first (reception-home.tsx); guests have no QR.
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/site/page-container";
import { PageHeader } from "@/components/kit/page-header";
import { ReceptionHome } from "./reception-home";

export default function ReceptionPage() {
  return <PageContainer className="max-w-xl"><Suspense fallback={null}><Content /></Suspense></PageContainer>;
}

async function Content() {
  const t = await getTranslations("door");
  return (
    <div className="space-y-5">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("intro")} />
      <ReceptionHome />
    </div>
  );
}
