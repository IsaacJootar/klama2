import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { activityMeta } from "@/lib/activity";

export default function ActivityPage() {
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Activity</h1>
        <p className="text-sm text-muted-foreground">Recent actions across the hotel</p>
      </header>
      <Suspense fallback={<FeedSkeleton />}>
        <Feed />
      </Suspense>
    </div>
  );
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function dayLabel(d: Date) {
  const today = startOfDay(new Date()).getTime();
  const day = startOfDay(d).getTime();
  if (day === today) return "Today";
  if (day === today - 86_400_000) return "Yesterday";
  return d.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" });
}

async function Feed() {
  await connection();
  const events = await prisma.activityLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: { select: { name: true } } },
  });

  if (events.length === 0) {
    return (
      <Card className="py-14 text-center text-sm text-muted-foreground">No activity recorded yet.</Card>
    );
  }

  // Group consecutive events by calendar day (already sorted newest-first).
  const groups: { label: string; events: typeof events }[] = [];
  for (const e of events) {
    const label = dayLabel(e.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.events.push(e);
    else groups.push({ label, events: [e] });
  }

  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <section key={g.label} className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.label}</h2>
          <Card className="divide-y divide-border p-0">
            {g.events.map((e) => {
              const meta = activityMeta(e.action);
              return (
                <div key={e.id} className="flex items-start gap-3 px-4 py-3">
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground">{e.summary}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{e.user?.name ?? "System"}</p>
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {e.createdAt.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" })}
                  </span>
                </div>
              );
            })}
          </Card>
        </section>
      ))}
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div className="space-y-5">
      {Array.from({ length: 2 }).map((_, s) => (
        <div key={s} className="space-y-2">
          <div className="h-3 w-20 animate-pulse rounded bg-muted" />
          <div className="h-40 animate-pulse rounded-xl bg-muted" />
        </div>
      ))}
    </div>
  );
}
