import { Crown, Sparkles } from "lucide-react";

export function CreditsView() {
  return (
    <div className="mx-auto mt-6 w-full max-w-xl space-y-3">
      <section className="glass-strong relative overflow-hidden rounded-2xl px-6 py-10 text-center">
        <div className="pointer-events-none absolute -top-16 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-accent/25 blur-3xl" />
        <div className="relative flex flex-col items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-full border border-glass-border bg-accent/20">
            <Crown className="h-7 w-7 text-foreground" />
          </span>
          <h2 className="text-2xl font-bold sm:text-3xl">Hme83319-jpg (zipper)</h2>
          <p className="text-sm font-medium tracking-wide text-muted-foreground">
            Creator Of Astral
          </p>
        </div>
      </section>

      <section className="glass rounded-xl px-5 py-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <Sparkles className="h-4 w-4" />
          Credits
        </div>
        <ul className="mt-2 space-y-1.5 text-sm">
          <li className="flex items-baseline justify-between gap-3">
            <span className="font-medium">Hme83319-jpg (zipper)</span>
            <span className="text-muted-foreground">Creator Of Astral</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
