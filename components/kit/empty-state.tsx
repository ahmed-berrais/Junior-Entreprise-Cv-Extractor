// What a list shows when there is nothing in it, so an empty screen never looks broken.
import type { LucideIcon } from "lucide-react";

export function EmptyState({ icon: Icon, title, text, action }: {
  icon: LucideIcon; title: React.ReactNode; text?: React.ReactNode; action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Icon className="size-6" aria-hidden />
      </span>
      <p className="font-heading text-lg font-semibold">{title}</p>
      {text && <p className="max-w-sm text-sm text-muted-foreground">{text}</p>}
      {action}
    </div>
  );
}
