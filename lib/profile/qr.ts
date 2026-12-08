// S1-32 · The candidate's QR code: the profile URL with the random public_id, nothing else.
// Anyone can scan a QR code; only logged-in companies can open what it points to (design §2.4).
import QRCode from "qrcode";

export const QR_SIZE = 800; // pixels: large enough to scan from a phone screen

export function profileUrl(appUrl: string, publicId: string) {
  return `${appUrl.replace(/\/+$/, "")}/p/${publicId}`;
}

export function qrPng(url: string): Promise<Buffer> {
  return QRCode.toBuffer(url, { type: "png", width: QR_SIZE, margin: 2, errorCorrectionLevel: "M" });
}

// The same QR as an SVG, for the admin's "Show QR" (app/api/admin/candidates/[userId]/qr).
export function qrSvg(url: string): Promise<string> {
  return QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M" });
}

// No file name helper on purpose: the QR is shown in the platform only, never downloaded (Ahmed, 02-11).
