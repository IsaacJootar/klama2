import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard, type StatTone } from "@/components/ui/stat-card";
import { roomStatusMeta } from "@/lib/room";
import { RoomActions } from "../room-actions";

// A focused work list for housekeeping: rooms that still need attention, in the
// order a cleaner works them — dirty first, then in-progress, then awaiting a
// final inspection. Occupied and ready rooms are out of the queue.
const RANK: Record<string, number> = { dirty: 0, cleaning: 1, inspection: 2 };

export default function HousekeepingPage() {
  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <Link href="/rooms" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          ← Rooms
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Housekeeping</h1>
        <p className="text-sm text-muted-foreground">Rooms waiting to be cleaned, inspected and turned over</p>
      </header>
      <Suspense fallback={<QueueSkeleton />}>
        <Queue />
      </Suspense>
    </div>
  );
}

async function Queue() {
  await connection();

  const rooms = await prisma.room.findMany({
    include: { roomType: true },
    orderBy: { number: "asc" },
  });

  const counts = new Map<string, number>();
  for (const r of rooms) counts.set(r.status, (counts.get(r.status) ?? 0) + 1);

  // The active work list, sorted dirty → cleaning → inspection, then by number.
  const queue = rooms
    .filter((r) => r.status in RANK)
    .sort((a, b) => RANK[a.status] - RANK[b.status] || a.number.localeCompare(b.number, undefined, { numeric: true }));

  const outOfService = rooms.filter((r) => r.status === "out_of_service");

  const stats: { label: string; status: string; tone: StatTone }[] = [
    { label: "To clean", status: "dirty", tone: "amber" },
    { label: "Cleaning", status: "cleaning", tone: "blue" },
    { label: "Inspection", status: "inspection", tone: "slate" },
    { label: "Ready", status: "ready", tone: "green" },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <StatCard key={s.status} tone={s.tone} label={s.label} value={counts.get(s.status) ?? 0} />
        ))}
      </div>

      {queue.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 py-14 text-center">
          <span className="text-3xl" aria-hidden>
            ✨
          </span>
          <p className="text-sm font-medium text-foreground">All caught up</p>
          <p className="text-sm text-muted-foreground">No rooms are waiting on housekeeping right now.</p>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {queue.map((r) => {
            const meta = roomStatusMeta(r.status);
            return (
              <Card key={r.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg font-bold tracking-tight">{r.number}</span>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{r.roomType.name}</p>
                </div>
                <div className="shrink-0 sm:w-64">
                  <RoomActions roomId={r.id} status={r.status} />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {outOfService.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Out of service</h2>
          <div className="space-y-2.5">
            {outOfService.map((r) => {
              const meta = roomStatusMeta(r.status);
              return (
                <Card key={r.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg font-bold tracking-tight">{r.number}</span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{r.roomType.name}</p>
                  </div>
                  <div className="shrink-0 sm:w-64">
                    <RoomActions roomId={r.id} status={r.status} />
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

function QueueSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
