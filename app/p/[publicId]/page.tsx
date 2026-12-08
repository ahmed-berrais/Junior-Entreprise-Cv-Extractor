// What a candidate's QR code opens: /p/<public_id> (random, rule 6).
// proxy.ts lets only companies and the admin reach it; the database's rules then decide which
// profile they may read (an active company: approved and not hidden; the admin: every one).
// Every read uses the visitor's own client, so nothing here can widen that.
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ProfileSchema } from "@/lib/profile/schema.gen";
import { PageContainer } from "@/components/site/page-container";
import { ProfileSheet } from "@/components/profile/profile-sheet";
import { PrintButton } from "@/components/kit/print-button";
import { Notice } from "@/components/kit/notice";
import { Chip } from "@/components/kit/chip";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const PUBLIC_ID = /^[A-Za-z0-9_-]{22}$/; // 16 random bytes, base64url (public.new_public_id)

export default function ProfilePage({ params }: { params: Promise<{ publicId: string }> }) {
  return (
    <PageContainer className="max-w-4xl">
      <Suspense fallback={<ProfileSkeleton />}>
        <Content params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function Content({ params }: { params: Promise<{ publicId: string }> }) {
  const [{ publicId }, user, t] = await Promise.all([params, getCurrentUser(), getTranslations("publicProfile")]);

  if (!user || (user.role !== "company" && user.role !== "admin")) return <Notice kind="warning" title={t("companiesOnly")} />;
  if (user.role === "company" && user.disabled) return <Notice kind="error" title={t("disabled")} />;
  if (!PUBLIC_ID.test(publicId)) notFound();

  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("profiles")
    .select("status, hidden, looking_for, data")
    .eq("public_id", publicId)
    .maybeSingle();
  if (error) return <Notice kind="error" title={t("failed")} />;
  if (!row) notFound();

  const parsed = ProfileSchema.safeParse({ ...row.data, looking_for: row.looking_for ?? null });
  if (!parsed.success) return <Notice kind="error" title={t("failed")} />;

  // Only the admin can ever reach these two states: the database hides them from companies.
  const badges = user.role === "admin" ? (
    <>
      {row.status !== "approved" && <Chip tone="warning">{t("draft")}</Chip>}
      {row.hidden && <Chip tone="danger">{t("hidden")}</Chip>}
    </>
  ) : null;

  return (
    <div className="space-y-5">
      <Link href="/company/cvs" className="no-print inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />{t("back")}
      </Link>
      <ProfileSheet profile={parsed.data} lookingFor={row.looking_for} badges={badges}
        actions={<PrintButton label={t("download")} />} />
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-5" aria-busy>
      <div className="h-5 w-32 animate-pulse rounded bg-muted" />
      <div className="h-48 animate-pulse rounded-2xl bg-card" />
      <div className="h-32 animate-pulse rounded-2xl bg-card" />
      <div className="h-64 animate-pulse rounded-2xl bg-card" />
    </div>
  );
}
