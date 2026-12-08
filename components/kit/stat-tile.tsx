// One number on a dashboard. `tone` colours the number when it needs attention (failures).
import { cn } from "cn";

export function StatTile({ label, value, hint, tone = "default" }: {
  label: React.ReactNode; value: React.ReactNode; hint?: React.ReactNode; tone?: "default" | "primary" | "danger" | "success";
}) {
  const color = { default: "text-foreground", primary: "text-primary", danger: "text-destructive", success: "text-success" }[tone];
  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("mt-2 font-heading text-3xl font-bold tabular-nums", color)}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
