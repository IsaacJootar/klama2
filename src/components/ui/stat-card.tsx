import { cn } from "@/lib/utils";

export type StatTone = "blue" | "slate" | "green" | "amber" | "red" | "brand";

// Solid gradient cards with white text — the Vytte "metric-card" look.
// Tone carries meaning: blue/slate are neutral, green is good, amber is a
// caution, red is bad, brand is the house teal.
const toneGradient: Record<StatTone, string> = {
  blue: "from-sky-700 to-sky-900 shadow-sky-900/25",
  slate: "from-slate-700 to-slate-900 shadow-slate-900/25",
  green: "from-emerald-600 to-emerald-700 shadow-emerald-900/25",
  amber: "from-amber-600 to-amber-700 shadow-amber-900/25",
  red: "from-red-600 to-red-800 shadow-red-900/25",
  brand: "from-brand-600 to-brand-800 shadow-brand-900/25",
};

export function StatCard({
  label,
  value,
  sub,
  tone = "blue",
  className,
}: {
  label: string;
  value: string | number;
  sub?: string;
  tone?: StatTone;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl bg-gradient-to-br p-5 text-white shadow-lg",
        toneGradient[tone],
        className,
      )}
    >
      {/* soft corner highlight */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-white/10 blur-2xl"
      />
      <p className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-white/80">{label}</p>
      <p className="mt-2 text-3xl font-extrabold leading-none tabular-nums">{value}</p>
      {sub && <p className="mt-1.5 text-xs text-white/75">{sub}</p>}
    </div>
  );
}
