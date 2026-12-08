"use client";
// The door volunteers' accounts. Adding one emails them a 10-character access code (never shown
// here, never stored). Remove them after the fair; their check-ins stay in the attendance list.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/kit/notice";
import { Surface } from "@/components/kit/surface";

type Receptionist = { id: string; email: string; name: string | null };
type Message = { kind: "success" | "warning" | "error"; text: string } | null;
const field = "h-11 w-full rounded-xl border border-input/40 bg-background px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export function ReceptionistsManager() {
  const t = useTranslations("receptionists");
  const [list, setList] = useState<Receptionist[] | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => fetch("/api/admin/receptionists", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((b) => setList(b.receptionists))
    .catch(() => setMessage({ kind: "error", text: t("loadFailed") })), [t]);
  useEffect(() => { void load(); }, [load]);

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true); setMessage(null);
    try {
      const r = await fetch("/api/admin/receptionists", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: data.get("name"), email: data.get("email") }) });
      const b = await r.json().catch(() => ({}));
      if (r.status === 201) {
        setMessage(b.warning === "emailFailed" ? { kind: "warning", text: t("emailFailed") } : { kind: "success", text: t("added") });
        form.reset(); void load();
      } else setMessage({ kind: "error", text: b.error === "emailUsed" ? t("emailUsed") : b.error === "invalid" ? t("invalid") : t("failed") });
    } catch { setMessage({ kind: "error", text: t("failed") }); }
    finally { setBusy(false); }
  }

  async function remove(r: Receptionist) {
    if (!window.confirm(t("confirmRemove", { name: r.name ?? r.email }))) return;
    const res = await fetch(`/api/admin/receptionists/${r.id}`, { method: "DELETE" });
    setMessage(res.status === 204 ? { kind: "success", text: t("removed") } : { kind: "error", text: t("failed") });
    void load();
  }

  return (
    <div className="space-y-5">
      {message && <Notice kind={message.kind} title={message.text} />}
      <Surface title={t("addTitle")}>
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="grid gap-1.5"><span className="text-sm font-medium">{t("name")}</span><input name="name" required maxLength={160} className={field} /></label>
          <label className="grid gap-1.5"><span className="text-sm font-medium">{t("email")}</span><input name="email" type="email" required maxLength={254} autoCapitalize="none" className={field} /></label>
          <Button type="submit" disabled={busy} className="min-h-11 gap-2"><UserPlus className="size-4" aria-hidden />{busy ? t("adding") : t("add")}</Button>
        </form>
        <p className="mt-3 text-sm text-muted-foreground">{t("addHint")}</p>
      </Surface>
      <Surface title={t("listTitle", { count: list?.length ?? 0 })}>
        {list === null ? <div className="h-16 animate-pulse rounded-xl bg-muted" /> : list.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="divide-y">
            {list.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0"><p className="truncate font-medium">{r.name ?? "—"}</p><p className="truncate text-sm text-muted-foreground">{r.email}</p></div>
                <Button type="button" variant="outline" onClick={() => void remove(r)} className="min-h-11 gap-2 text-destructive hover:bg-destructive-soft">
                  <Trash2 className="size-4" aria-hidden />{t("remove")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Surface>
    </div>
  );
}
