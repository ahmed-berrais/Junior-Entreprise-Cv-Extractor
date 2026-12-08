// One result in the CV grid (S2-02 screen 3): who, what they're looking for, where, how to reach
// them, their top skills. The whole card opens the profile.
import Link from "next/link";
import { ArrowRight, GraduationCap, Mail, MapPin } from "lucide-react";
import { Chip } from "@/components/kit/chip";
import type { toCard } from "@/lib/search/run-search";

type Card = ReturnType<typeof toCard>;

export function CandidateCard({ card, labels }: {
  card: Card;
  labels: { lookingFor: string | null; domain: string | null; open: string; noName: string; more: (n: number) => string };
}) {
  const shown = card.skills.slice(0, 5);
  const extra = card.skills.length - shown.length;
  return (
    <Link href={`/p/${card.public_id}`}
      className="group flex h-full flex-col rounded-2xl border bg-card p-5 transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-[0_8px_24px_rgba(11,91,211,0.08)] focus-visible:outline-2 focus-visible:outline-primary">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-heading text-lg font-semibold leading-snug">{card.name ?? labels.noName}</p>
        {labels.lookingFor && <Chip tone="primary" className="shrink-0">{labels.lookingFor}</Chip>}
      </div>
      {card.headline && <p className="mt-1 line-clamp-2 text-sm text-foreground/85">{card.headline}</p>}
      {labels.domain && <Chip tone="outline" className="mt-3 self-start uppercase tracking-wide">{labels.domain}</Chip>}
      <div className="mt-3 space-y-1.5 text-sm text-muted-foreground">
        {card.school && <p className="flex items-center gap-2 truncate"><GraduationCap className="size-4 shrink-0" aria-hidden />{card.school}</p>}
        {card.city && <p className="flex items-center gap-2"><MapPin className="size-4 shrink-0" aria-hidden />{card.city}</p>}
        {card.email && <p className="flex items-center gap-2 truncate"><Mail className="size-4 shrink-0" aria-hidden /><span className="truncate">{card.email}</span></p>}
      </div>
      {shown.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5 border-t pt-4">
          {shown.map((s) => <Chip key={s} tone="primary">{s}</Chip>)}
          {extra > 0 && <Chip>{labels.more(extra)}</Chip>}
        </div>
      )}
      <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-primary">
        {labels.open}<ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
      </span>
    </Link>
  );
}
