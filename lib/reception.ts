// Own build (02-11) · What the door scanner read → the profile's public_id.
// A candidate's QR holds the profile URL (https://…/p/<public_id>, lib/profile/qr.ts). The scanner
// may hand over the whole URL or, typed by hand, the code alone. Anything else is refused before
// it reaches the database.
const PUBLIC_ID = /^[A-Za-z0-9_-]{8,64}$/;

export function publicIdFromScan(scanned: unknown): string | null {
  if (typeof scanned !== "string") return null;
  const text = scanned.trim();
  if (PUBLIC_ID.test(text)) return text;
  try {
    const parts = new URL(text).pathname.split("/").filter(Boolean);
    return parts.length === 2 && parts[0] === "p" && PUBLIC_ID.test(parts[1]) ? parts[1] : null;
  } catch {
    return null;
  }
}
