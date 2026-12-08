// Own build (08-12) · The door's guest form: invited guests and professionals who come in without a
// student QR. Shared by the form, the API and the admin export. The list of "heard from" values must
// match the check in supabase/migrations/20261208100000_guests_and_full_candidate_delete.sql.
import { z } from "zod";

export const HEARD_FROM = [
  "facebook", "instagram", "linkedin", "tiktok", "university", "friend", "poster",
  "club_member", "email", "company", "website", "other",
] as const;
export type HeardFrom = (typeof HEARD_FROM)[number];

export const GuestInput = z.object({
  first_name: z.string().trim().min(1).max(80),
  last_name: z.string().trim().min(1).max(80),
  phone: z.string().trim().min(6).max(30).regex(/^[+0-9 ()./-]+$/),
  goal: z.string().trim().min(1).max(500),
  heard_from: z.enum(HEARD_FROM),
}).strict();

export type Guest = z.infer<typeof GuestInput> & { id: string; created_at: string };
