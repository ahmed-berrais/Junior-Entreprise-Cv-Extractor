// The white card every block sits on (S2-02's look), with an optional titled header.
import { cn } from "cn";

export function Surface({ title, action, className, children, ...props }: Omit<React.ComponentProps<"section">, "title"> & {
  title?: React.ReactNode; action?: React.ReactNode;
}) {
  return (
    <section className={cn("rounded-2xl border bg-card p-5 shadow-[0_1px_2px_rgba(20,27,45,0.04)] sm:p-6", className)} {...props}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="font-heading text-lg font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
