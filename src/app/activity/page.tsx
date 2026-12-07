import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { activityMeta } from "@/lib/activity";

// Filter groups — each maps to the action keys it covers.
const FILTERS = [
  { key: "all", label: "All", actions: null as string[] | null },
  { key: "bookings", label: "Bookings", actions: ["booking.create", "reservation.check_in", "reservation.check_out"] },
  { key: "money", label: "Money", actions: ["payment.record", "charge.add", "expense.create", "expense.delete"] },
  {
    key: "staff",
    label: "Staff",
    actions: ["staff.create", "staff.update", "staff.activate", "staff.deactivate", "staff.reset_password"],
  },
  { key: "guests", label: "Guests", actions: ["guest.create", "guest.update"] },
  { key: "rooms", label: "Rooms", actions: ["housekeeping.status"] },
] as const;

export default function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Activity</h1>
        <p className="text-sm text-muted-foreground">Recent actions across the hotel</p>
      </header>
      <Suspense fallback={<FeedSkeleton />}>
        <Feed searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function FilterBar({ active }: { active: string }) {
  return (
    <nav className="flex gap-2 overflow-x-auto pb-1">
      {FILTERS.map((f) => {
        const on = f.key === active;
        const href = f.key === "all" ? "/activity" : `/activity?type=${f.key}`;
        return (
          <Link
            key={f.key}
            href={href}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
              on
                ? "bg-brand-600 text-white"
                : "border border-border bg-surface text-muted-foreground hover:text-foreground",
            )}
          >
            {f.label}
          </Link>
        );
      })}
    </nav>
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

async function Feed({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  await connection();
  const { type } = await searchParams;
  const filter = FILTERS.find((f) => f.key === type) ?? FILTERS[0];
  const where: Prisma.ActivityLogWhereInput = filter.actions
    ? { action: { in: [...filter.actions] } }
    : {};

  const events = await prisma.activityLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: { select: { name: true } } },
  });

  if (events.length === 0) {
    return (
      <div className="space-y-4">
        <FilterBar active={filter.key} />
        <Card className="py-14 text-center text-sm text-muted-foreground">
          {filter.key === "all" ? "No activity recorded yet." : "Nothing here yet."}
        </Card>
      </div>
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
      <FilterBar active={filter.key} />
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
