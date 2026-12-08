// Small labels: skills, "PFE", statuses. Tones map to the S1-11 tokens plus the status colours.
import { cn } from "cn";

const TONES = {
  neutral: "bg-muted text-muted-foreground",
  primary: "bg-primary-soft text-primary",
  accent: "bg-accent/20 text-[#6B4E00]",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-destructive-soft text-destructive",
  outline: "border bg-card text-foreground",
} as const;

export type ChipTone = keyof typeof TONES;

export function Chip({ tone = "neutral", className, ...props }: React.ComponentProps<"span"> & { tone?: ChipTone }) {
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1 truncate rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[tone], className)} {...props} />
  );
}
