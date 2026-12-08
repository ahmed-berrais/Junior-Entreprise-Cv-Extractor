// S1-32 · "Profile approved": the candidate's QR code, their business card at the fair.
// The QR code holds only the profile URL with the random public_id, never a name or an email.
// Shown here only: no download button, no file (Ahmed, 02-11). The student shows it on their phone.
// It reads the login cookie, so it sits inside <Suspense> (Next.js 16, see README).
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { profileUrl, qrPng, QR_SIZE } from "@/lib/profile/qr";
import { buttonVariants } from "@/components/ui/button";
import { BrandMark } from "@/components/shell/brand-mark";
import { Notice } from "@/components/kit/notice";
import { getTranslations } from "next-intl/server";

export default async function ApprovedPage() {
  const t = await getTranslations("approved");
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-4 py-6">
      <Suspense fallback={<p role="status">{t("loading")}</p>}>
        <ApprovedProfile />
      </Suspense>
    </main>
  );
}

async function ApprovedProfile() {
  const t = await getTranslations("approved");
  const user = await getCurrentUser();
  if (!user || user.role !== "candidate") return <p role="alert">{t("unauthorized")}</p>;

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("status, public_id, data")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!profile || profile.status !== "approved") {
    return (
      <>
        <p role="status">{t("notApproved")}</p>
        <a className={buttonVariants({ variant: "outline" })} href="/candidate/review">{t("toReview")}</a>
      </>
    );
  }
  if (!process.env.APP_URL) return <p role="alert">{t("unavailable")}</p>;

  const png = await qrPng(profileUrl(process.env.APP_URL, profile.public_id));
  const src = `data:image/png;base64,${png.toString("base64")}`;
  const profileCopy = await getTranslations("myProfile");
  const name = (profile.data as { basics?: { name?: string | null; headline?: string | null } })?.basics;
  return (
    <>
      {/* The pass: what the student holds up at the door and at every booth. */}
      <div className="w-full overflow-hidden rounded-3xl border bg-card shadow-[0_12px_40px_rgba(11,91,211,0.12)]">
        <div className="flex items-center gap-3 bg-primary px-5 py-4 text-primary-foreground">
          <BrandMark className="size-10 bg-white/15" />
          <div className="leading-tight"><p className="font-heading font-bold">{t("passTitle")}</p><p className="text-sm text-white/80">{t("passDate")}</p></div>
        </div>
        <div className="flex flex-col items-center gap-4 px-6 py-6 text-center">
          <div>
            <h1 className="font-heading text-2xl font-bold">{name?.name ?? t("title")}</h1>
            {name?.headline && <p className="mt-1 text-sm text-muted-foreground">{name.headline}</p>}
          </div>
          {/* A data: URL, so there is no public image route to guess; next/image doesn't apply. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} width={QR_SIZE} height={QR_SIZE} alt={t("qrAlt")} className="h-auto w-full max-w-[18rem] rounded-xl" />
          <p className="font-medium">{t("explain")}</p>
        </div>
      </div>
      <div className="grid w-full gap-3">
        <Notice kind="info" title={t("tipDoorTitle")}>{t("tipDoor")}</Notice>
        <Notice kind="info" title={t("tipBrightTitle")}>{t("tipBright")}</Notice>
      </div>
      <a className={buttonVariants({ variant: "outline", className: "min-h-11 w-full" })} href="/candidate/profile">{profileCopy("back")}</a>
    </>
  );
}
