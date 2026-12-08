// The text of the emails the platform sends (own build, 02-11). No server-only import here, so the
// unit tests read it without a mail server; lib/mail.ts sends it.

export type AccessCodeMail = { to: string; name: string; code: string; kind: "company" | "receptionist" };

const LOGIN_PATH = { company: "/company/login", receptionist: "/reception/login" } as const;
const SUBJECT = {
  company: "Pristini JE — Company access / Accès entreprise",
  receptionist: "Pristini JE — Reception access / Accès accueil",
} as const;
const ROLE_LINE = {
  company: ["Welcome to the Pristini JE CV platform.", "Bienvenue sur la plateforme CV de Pristini JE."],
  receptionist: ["You check visitors in at the entrance of the job fair.", "Vous enregistrez les visiteurs à l’entrée du forum."],
} as const;

// The email itself, kept apart from sending it so a unit test can read it without a mail server.
export function accessCodeMail({ to, name, code, kind }: AccessCodeMail, appUrl: string) {
  const url = new URL(LOGIN_PATH[kind], appUrl).toString();
  const [en, fr] = ROLE_LINE[kind];
  const text =
    `Hello ${name},\n\n${en}\nLog in: ${url}\nEmail: ${to}\nAccess code: ${code}\n\n` +
    `This code replaces any previous code. Keep it private. Contact the organisers if you need help.\n\n` +
    `Bonjour ${name},\n\n${fr}\nConnexion : ${url}\nE-mail : ${to}\nCode d’accès : ${code}\n\n` +
    `Ce code remplace tout ancien code. Gardez-le confidentiel. Contactez les organisateurs si vous avez besoin d’aide.\n\n` +
    `Pristini Junior Entreprise`;
  return { to, subject: SUBJECT[kind], text };
}
