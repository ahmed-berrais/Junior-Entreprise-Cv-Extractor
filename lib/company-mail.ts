import "server-only";
import { sendAccessCode } from "@/lib/mail";

// Kept for the company routes (S2-04); the email itself lives in lib/mail.ts.
export function sendCompanyCode(email: string, name: string, code: string) {
  return sendAccessCode({ to: email, name, code, kind: "company" });
}
