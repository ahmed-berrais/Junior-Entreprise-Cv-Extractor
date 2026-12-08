// A message in the page: info, success, warning or error. Errors are announced to screen readers.
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "cn";

const KINDS = {
  info: { box: "border-primary/25 bg-primary-soft text-foreground", icon: Info, iconColor: "text-primary" },
  success: { box: "border-success/25 bg-success-soft text-foreground", icon: CircleCheck, iconColor: "text-success" },
  warning: { box: "border-warning/25 bg-warning-soft text-foreground", icon: TriangleAlert, iconColor: "text-warning" },
  error: { box: "border-destructive/25 bg-destructive-soft text-foreground", icon: CircleAlert, iconColor: "text-destructive" },
} as const;

export function Notice({ kind = "info", title, children, className }: {
  kind?: keyof typeof KINDS; title?: React.ReactNode; children?: React.ReactNode; className?: string;
}) {
  const k = KINDS[kind];
  const Icon = k.icon;
  return (
    <div role={kind === "error" ? "alert" : undefined} className={cn("flex gap-3 rounded-xl border p-4 text-sm", k.box, className)}>
      <Icon className={cn("mt-0.5 size-5 shrink-0", k.iconColor)} aria-hidden />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-muted-foreground">{children}</div>}
      </div>
    </div>
  );
}
