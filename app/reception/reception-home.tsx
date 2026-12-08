"use client";
// Own build (08-12) · What the door volunteer sees after logging in: two big buttons. "Open the
// scanner" for students (their QR), "Add a guest" for invited guests and professionals, who have no
// QR. The camera no longer starts by itself: the volunteer chooses.
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ScanLine, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DoorScanner } from "./door-scanner";
import { GuestForm } from "./guest-form";

type Mode = "menu" | "scan" | "guest";

export function ReceptionHome() {
  const t = useTranslations("door");
  const [mode, setMode] = useState<Mode>("menu");

  if (mode === "menu") {
    return (
      <div className="grid gap-4">
        <button type="button" onClick={() => setMode("scan")}
          className="flex min-h-32 items-center gap-4 rounded-2xl bg-primary p-6 text-left text-primary-foreground shadow-sm active:scale-[0.99]">
          <ScanLine className="size-12 shrink-0" aria-hidden />
          <span className="grid gap-1"><span className="font-heading text-2xl font-bold">{t("menu.scan")}</span><span className="text-sm opacity-90">{t("menu.scanHint")}</span></span>
        </button>
        <button type="button" onClick={() => setMode("guest")}
          className="flex min-h-32 items-center gap-4 rounded-2xl border-2 border-primary bg-card p-6 text-left shadow-sm active:scale-[0.99]">
          <UserPlus className="size-12 shrink-0 text-primary" aria-hidden />
          <span className="grid gap-1"><span className="font-heading text-2xl font-bold">{t("menu.guest")}</span><span className="text-sm text-muted-foreground">{t("menu.guestHint")}</span></span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Button type="button" variant="outline" onClick={() => setMode("menu")} className="min-h-11 gap-2">
        <ArrowLeft className="size-4" aria-hidden />{t("menu.back")}
      </Button>
      {mode === "scan" ? <DoorScanner /> : <GuestForm />}
    </div>
  );
}
