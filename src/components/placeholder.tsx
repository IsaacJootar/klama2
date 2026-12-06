import { Card } from "@/components/ui/card";

export function Placeholder({ title, blurb }: { title: string; blurb: string }) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      </header>
      <Card className="flex flex-col items-center gap-2 py-14 text-center">
        <p className="text-sm font-medium text-foreground">Coming soon</p>
        <p className="max-w-sm text-sm text-muted-foreground">{blurb}</p>
      </Card>
    </div>
  );
}
