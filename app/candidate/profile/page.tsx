// S2-15 · My profile: where the candidate stands, what they can do, and exactly what recruiters see
// (the same sheet as /p, so there are no surprises at the booth).
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { FilePenLine, QrCode, Upload } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ProfileSchema } from "@/lib/profile/schema.gen";
import { ProfileSheet } from "@/components/profile/profile-sheet";
import { ProfileControls } from "@/components/profile/profile-controls";
import { DeleteAccount } from "@/components/profile/delete-account";
import { PageContainer } from "@/components/site/page-container";
import { PageHeader } from "@/components/kit/page-header";
import { Surface } from "@/components/kit/surface";
import { Notice } from "@/components/kit/notice";
import { Chip } from "@/components/kit/chip";
import { buttonVariants } from "@/components/ui/button";

async function Content() {
  const t = await getTranslations("myProfile");
  const user = await getCurrentUser();
  if (user?.role !== "candidate") redirect("/candidate/login");
  const client = await createClient();
  const { data: profile, error } = await client.from("profiles").select("data,status,hidden,looking_for").eq("user_id", user.id).maybeSingle();
  if (error) return <Notice kind="error" title={t("failed")} />;
  if (!profile) return (
    <div className="space-y-5">
      <PageHeader title={t("title")} />
      <Notice kind="info" title={t("noProfile")} />
      <Link href="/candidate/upload" className={buttonVariants({ className: "min-h-11 gap-2" })}><Upload className="size-4" aria-hidden />{t("upload")}</Link>
      <DeleteAccount />
    </div>
  );

  const approved = profile.status === "approved";
  const parsed = approved ? ProfileSchema.safeParse({ ...profile.data, looking_for: profile.looking_for ?? null }) : null;
  const status = profile.hidden ? { tone: "danger", label: t("hidden") } as const
    : approved ? { tone: "success", label: t("approved") } as const : { tone: "warning", label: t("draft") } as const;

  return (
    <div className="space-y-5">
      <PageHeader title={t("title")} description={<span className="inline-flex items-center gap-2">{t("status")}: <Chip tone={status.tone}>{status.label}</Chip></span>} />
      <Surface>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("actions")}>
          {approved && <Link className={buttonVariants({ className: "min-h-11 gap-2" })} href="/candidate/approved"><QrCode className="size-4" aria-hidden />{t("showQr")}</Link>}
          <Link className={buttonVariants({ variant: approved ? "outline" : "default", className: "min-h-11 gap-2" })} href={approved ? "/candidate/profile/edit" : "/candidate/review"}><FilePenLine className="size-4" aria-hidden />{t("edit")}</Link>
          <Link className={buttonVariants({ variant: "outline", className: "min-h-11 gap-2" })} href="/candidate/upload"><Upload className="size-4" aria-hidden />{t("upload")}</Link>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{t("qrStable")}</p>
        <div className="mt-5 border-t pt-5"><ProfileControls hidden={profile.hidden} /></div>
      </Surface>

      {approved && parsed?.success ? (
        <section className="space-y-3" aria-labelledby="as-recruiters">
          <h2 id="as-recruiters" className="font-heading text-lg font-semibold">{t("asRecruiters")}</h2>
          <ProfileSheet profile={parsed.data} lookingFor={profile.looking_for} />
        </section>
      ) : !approved ? <Notice kind="warning" title={t("draftHint")} /> : <Notice kind="error" title={t("failed")} />}

      <DeleteAccount />
    </div>
  );
}
export default function Page() { return <PageContainer className="max-w-4xl"><Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-card" />}><Content /></Suspense></PageContainer>; }
