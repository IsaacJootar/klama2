import { cn } from "@/lib/utils";

type Tone = "neutral" | "green" | "amber" | "red" | "brand";

const tones: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  green: "bg-emerald-100 text-emerald-700",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-700",
  brand: "bg-brand-50 text-brand-700",
};

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: Tone }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", tones[tone])}>
      {children}
    </span>
  );
}
