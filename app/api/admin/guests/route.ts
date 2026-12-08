// Own build (08-12) · GET /api/admin/guests — the door's guest list as a CSV file, for the university
// after the fair. Admin only. Semicolons and a UTF-8 BOM so Excel (French) opens it in columns with
// the accents right.
import { authorize } from "@/lib/api-access";
import { createAdminClient } from "@/lib/supabase/admin";
import fr from "@/messages/fr.json";

const cell = (v: unknown) => {
  const s = String(v ?? "");
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(request: Request) {
  const access = await authorize(request, "admin");
  if (access.response) return access.response;
  const { data, error } = await createAdminClient().from("guests")
    .select("first_name, last_name, phone, goal, heard_from, created_at").order("created_at");
  if (error) return Response.json({ error: "failed" }, { status: 500 });
  const head = ["Prénom", "Nom", "Téléphone", "Objectif de la visite", "A connu l'événement par", "Arrivé le"];
  const tunis = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Tunis" });
  const lines = (data ?? []).map((g) => [g.first_name, g.last_name, g.phone, g.goal, fr.guests.heard[g.heard_from as keyof typeof fr.guests.heard] ?? g.heard_from, tunis.format(new Date(g.created_at))].map(cell).join(";"));
  const csv = "﻿" + [head.join(";"), ...lines].join("\r\n") + "\r\n";
  return new Response(csv, { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="invites-pristini-job-fair.csv"',
    "Cache-Control": "no-store",
  } });
}
