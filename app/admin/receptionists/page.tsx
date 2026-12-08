// Own build (02-11) · /admin/receptionists — who may run the door scanner. Admin only (proxy.ts).
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { isAdmin } from "@/lib/admin";
import { PageContainer } from "@/components/site/page-container";
import { PageHeader } from "@/components/kit/page-header";
import { Notice } from "@/components/kit/notice";
import { ReceptionistsManager } from "./receptionists-manager";

export default function ReceptionistsPage() {
  return <PageContainer className="max-w-4xl"><Suspense fallback={null}><Content /></Suspense></PageContainer>;
}

async function Content() {
  const t = await getTranslations("receptionists");
  if (!(await isAdmin())) return <Notice kind="warning" title={t("adminOnly")} />;
  return <div className="space-y-5"><PageHeader title={t("title")} description={t("intro")} /><ReceptionistsManager /></div>;
}
