// The club monogram, safe to use from client components (no server imports here).
import { cn } from "cn";

export function BrandMark({ className = "size-9" }: { className?: string }) {
  // The club monogram on the club blue, with the yellow dot of S1-11's accent.
  return (
    <span aria-hidden className={cn("relative flex shrink-0 items-center justify-center rounded-xl bg-primary font-heading text-sm font-bold text-primary-foreground", className)}>
      JE
      <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-accent ring-2 ring-card" />
    </span>
  );
}
