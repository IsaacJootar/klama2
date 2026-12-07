import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { cn } from "@/lib/utils";
import { STATUS_META, type ReservationStatus } from "@/lib/reservation";

// A 14-day availability grid (rooms × days). Read-only planning view; the grid
// scrolls horizontally on small screens with the room column pinned left.
const DAYS = 14;

// Fill colour for each reservation status (keyed off STATUS_META tones).
const TONE_BG: Record<string, string> = {
  amber: "bg-amber-400",
  green: "bg-emerald-500",
  neutral: "bg-slate-300",
  brand: "bg-brand-500",
  red: "bg-red-400",
};

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function ymd(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}
function parseStart(s?: string) {
  if (s) {
    const [y, m, d] = s.split("-").map(Number);
    if (y && m && d) {
      const dt = new Date(y, m - 1, d);
      if (!Number.isNaN(dt.getTime())) return startOfDay(dt);
    }
  }
  return startOfDay(new Date());
}

export default function OccupancyCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string }>;
}) {
  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <Link href="/rooms" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          ← Rooms
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Occupancy</h1>
      </header>
      <Suspense fallback={<CalendarSkeleton />}>
        <Calendar searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Calendar({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  await connection();
  const { start: startParam } = await searchParams;

  const windowStart = parseStart(startParam);
  const windowEnd = addDays(windowStart, DAYS);
  const today = startOfDay(new Date());
  const days = Array.from({ length: DAYS }, (_, i) => addDays(windowStart, i));

  const [rooms, links] = await Promise.all([
    prisma.room.findMany({ include: { roomType: true }, orderBy: { number: "asc" } }),
    prisma.reservationRoom.findMany({
      where: {
        reservation: {
          status: { in: ["booked", "checked_in", "checked_out"] },
          checkIn: { lt: windowEnd },
          checkOut: { gt: windowStart },
        },
      },
      include: { reservation: { include: { guest: true } } },
    }),
  ]);

  // Group the reservation→room links by room for quick per-row lookup.
  type Link = (typeof links)[number];
  const byRoom = new Map<string, Link[]>();
  for (const l of links) {
    const arr = byRoom.get(l.roomId);
    if (arr) arr.push(l);
    else byRoom.set(l.roomId, [l]);
  }

  const rangeLabel = `${windowStart.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
  })} – ${addDays(windowEnd, -1).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })}`;

  const prev = ymd(addDays(windowStart, -DAYS));
  const next = ymd(addDays(windowStart, DAYS));
  const navBtn =
    "flex h-9 items-center rounded-lg border border-border bg-surface px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground";

  return (
    <div className="space-y-4">
      {/* Window navigation */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link href={`/rooms/calendar?start=${prev}`} aria-label="Previous two weeks" className={navBtn}>
            ←
          </Link>
          <Link href="/rooms/calendar" className={navBtn}>
            Today
          </Link>
          <Link href={`/rooms/calendar?start=${next}`} aria-label="Next two weeks" className={navBtn}>
            →
          </Link>
        </div>
        <span className="text-sm font-medium text-muted-foreground">{rangeLabel}</span>
      </div>

      <Legend />

      {rooms.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface py-14 text-center text-sm text-muted-foreground">
          No rooms yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 border-b border-r border-border bg-surface px-2 py-2 text-left text-xs font-semibold text-muted-foreground">
                  Room
                </th>
                {days.map((d, i) => {
                  const isToday = d.getTime() === today.getTime();
                  const weekend = d.getDay() === 0 || d.getDay() === 6;
                  return (
                    <th
                      key={i}
                      className={cn(
                        "min-w-[2.75rem] border-b border-border px-1 py-1.5 text-center",
                        weekend && "bg-muted/40",
                        isToday && "bg-brand-50",
                      )}
                    >
                      <div className="text-[10px] uppercase leading-none text-muted-foreground">
                        {d.toLocaleDateString("en-NG", { weekday: "short" }).slice(0, 2)}
                      </div>
                      <div
                        className={cn(
                          "mt-0.5 text-xs font-semibold tabular-nums leading-none",
                          isToday && "text-brand-700",
                        )}
                      >
                        {d.getDate()}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rooms.map((room) => {
                const oos = room.status === "out_of_service";
                const roomLinks = byRoom.get(room.id) ?? [];
                return (
                  <tr key={room.id}>
                    <th
                      className={cn(
                        "sticky left-0 z-10 border-b border-r border-border bg-surface px-2 py-1.5 text-left align-middle",
                        oos && "opacity-60",
                      )}
                    >
                      <div className="font-semibold tabular-nums leading-tight">{room.number}</div>
                      <div className="max-w-[6rem] truncate text-[10px] text-muted-foreground">
                        {oos ? "Out of service" : room.roomType.name}
                      </div>
                    </th>
                    {days.map((d, i) => {
                      const t = d.getTime();
                      const cover = roomLinks.find((l) => {
                        const ci = startOfDay(l.reservation.checkIn).getTime();
                        const co = startOfDay(l.reservation.checkOut).getTime();
                        return ci <= t && t < co;
                      });
                      const weekend = d.getDay() === 0 || d.getDay() === 6;
                      const isToday = t === today.getTime();

                      let bar = null;
                      if (cover) {
                        const ci = startOfDay(cover.reservation.checkIn).getTime();
                        const co = startOfDay(cover.reservation.checkOut).getTime();
                        const startsHere = ci === t;
                        const endsHere = co === addDays(d, 1).getTime();
                        const meta =
                          STATUS_META[cover.reservation.status as ReservationStatus] ?? STATUS_META.booked;
                        bar = (
                          <div
                            className={cn(
                              "h-6 min-w-0 flex-1",
                              TONE_BG[meta.tone] ?? "bg-slate-300",
                              startsHere && "ml-0.5 rounded-l-md",
                              endsHere && "mr-0.5 rounded-r-md",
                            )}
                          />
                        );
                      }
                      return (
                        <td
                          key={i}
                          className={cn(
                            "border-b border-border p-0 align-middle",
                            !cover && weekend && "bg-muted/30",
                            !cover && isToday && "bg-brand-50/60",
                          )}
                        >
                          <div className="flex h-8 items-center">{bar}</div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Legend() {
  const items: { tone: string; label: string }[] = [
    { tone: "amber", label: "Booked" },
    { tone: "green", label: "In house" },
    { tone: "neutral", label: "Checked out" },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-center gap-1.5">
          <span className={cn("h-3 w-4 rounded-sm", TONE_BG[it.tone])} />
          {it.label}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="h-3 w-4 rounded-sm border border-border bg-surface" />
        Available
      </span>
    </div>
  );
}

function CalendarSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-9 w-48 animate-pulse rounded-lg bg-muted" />
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
