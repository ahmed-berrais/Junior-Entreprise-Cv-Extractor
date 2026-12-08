import "server-only";
import nodemailer from "nodemailer";

// Every email the platform sends itself (the auth emails go through Supabase's own SMTP settings).
// Plain text only: a company or person name can never inject HTML. Codes are never stored or logged.

import { accessCodeMail, type AccessCodeMail } from "@/lib/mail-text";

export async function sendAccessCode(mail: AccessCodeMail) {
  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, APP_URL } = process.env;
  const port = Number(process.env.SMTP_PORT || 465);
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !APP_URL || !Number.isInteger(port)) throw new Error("Mail is not configured");
  const transport = nodemailer.createTransport({
    host: SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465,
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD }, connectionTimeout: 10_000, socketTimeout: 20_000,
  });
  await transport.sendMail({ from: `Pristini JE — CV Platform <${SMTP_USER}>`, ...accessCodeMail(mail, APP_URL) });
}
