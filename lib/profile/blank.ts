// Own build (02-11) · "I don't have a CV yet": the candidate builds the profile by hand.
// The draft starts empty but valid for the review form (DraftSchema): no upload, no AI, no job, so
// there is no file to delete (rule 2). Then the usual path: review → approve → embedding → QR code.
import type { ProfileDraft } from "./draft-schema";

export const LOOKING_FOR = ["pfe", "internship", "job"] as const;
export type LookingFor = (typeof LOOKING_FOR)[number];

export function blankDraft(email: string | null, lookingFor: LookingFor): ProfileDraft & { looking_for: LookingFor } {
  return {
    basics: { name: null, email, phone: null, city: null, country: null, headline: null, summary: null, links: [] },
    availability: null,
    education: [], experience: [], projects: [], skills: [], languages: [], certifications: [],
    // The candidate changes these in the form; "other" and "student" are the honest defaults.
    classification: { domain: "other", seniority: "student", years_experience: 0 },
    looking_for: lookingFor,
  } as ProfileDraft & { looking_for: LookingFor };
}
