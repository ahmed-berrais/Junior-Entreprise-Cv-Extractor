// Own build (02-11) · GET /api/admin/candidates/:userId/qr — the admin's "Show QR" button: the
// candidate's QR code as an SVG to display on screen (a student who lost their phone at the door).
// The QR is never offered as a file to download, for anyone (Ahmed, 02-11).
import { z } from "zod";
import { authorize } from "@/lib/api-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { profileUrl, qrSvg } from "@/lib/profile/qr";

export async function GET(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const access = await authorize(request, "admin");
  if (access.response) return access.response;
  const { userId } = await params;
  if (!z.uuid().safeParse(userId).success) return Response.json({ error: "notFound" }, { status: 404 });
  if (!process.env.APP_URL) return Response.json({ error: "unavailable" }, { status: 503 });
  const { data } = await createAdminClient().from("profiles").select("public_id").eq("user_id", userId).maybeSingle();
  if (!data) return Response.json({ error: "notFound" }, { status: 404 });
  const svg = await qrSvg(profileUrl(process.env.APP_URL, data.public_id));
  // inline, never attachment: shown in the page, not saved as a file
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Content-Disposition": "inline", "Cache-Control": "no-store" } });
}
