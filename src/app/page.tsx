import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { naira } from "@/lib/utils";

export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <TodayContent />
    </Suspense>
  );
}

function dayRange(d = new Date()) {
  const start = new Date(d);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

// Primary room number, with "+N" when the booking holds extra rooms.
function roomLabel(r: { room: { number: string } | null; rooms: { id: string }[] }) {
  if (!r.room) return "—";
  const extra = r.rooms.length - 1;
  return extra > 0 ? `${r.room.number} +${extra}` : r.room.number;
}

async function TodayContent() {
  await connection(); // request-time render: reads the clock and the live DB
  const { start, end } = dayRange();

  const [arrivals, departures, inHouse, rooms, paymentsToday, openInvoices] = await Promise.all([
    prisma.reservation.findMany({
      where: { status: "booked", checkIn: { gte: start, lt: end } },
      include: { guest: true, room: true, rooms: { select: { id: true } } },
      orderBy: { checkIn: "asc" },
    }),
    prisma.reservation.findMany({
      where: { status: "checked_in", checkOut: { gte: start, lt: end } },
      include: { guest: true, room: true, rooms: { select: { id: true } } },
      orderBy: { checkOut: "asc" },
    }),
    prisma.reservation.count({ where: { status: "checked_in" } }),
    prisma.room.findMany({ select: { status: true } }),
    prisma.payment.findMany({ where: { paidAt: { gte: start, lt: end } }, select: { amount: true } }),
    prisma.invoice.findMany({
      where: { status: "open" },
      include: { items: true, payments: true },
    }),
  ]);

  const totalRooms = rooms.length;
  const occupied = rooms.filter((r) => r.status === "occupied").length;
  const ready = rooms.filter((r) => r.status === "ready").length;

  const todayRevenue = paymentsToday.reduce((s, p) => s + p.amount, 0);

  const outstanding = openInvoices.reduce((sum, inv) => {
    const charges = inv.items.reduce((s, i) => s + i.amount + i.tax, 0);
    const paid = inv.payments.reduce((s, p) => s + p.amount, 0);
    return sum + Math.max(0, charges - paid);
  }, 0);

  const today = new Date().toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Today</h1>
        <p className="text-sm text-muted-foreground">{today}</p>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Arrivals" value={arrivals.length} sub="expected today" />
        <StatCard tone="amber" label="Departures" value={departures.length} sub="due to check out" />
        <StatCard tone="brand" label="In house" value={inHouse} sub="guests staying" />
        <StatCard tone="slate" label="Rooms" value={`${occupied}/${totalRooms}`} sub={`${ready} ready to sell`} />
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatCard tone="green" label="Payments today" value={naira(todayRevenue)} sub="money received" />
        <StatCard
          tone={outstanding > 0 ? "red" : "slate"}
          label="Outstanding"
          value={naira(outstanding)}
          sub="unpaid invoice balances"
        />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Arrivals</h2>
          <GuestList
            rows={arrivals.map((r) => ({ id: r.id, name: r.guest.name, room: roomLabel(r) }))}
            empty="No arrivals expected today."
          />
        </Card>
        <Card>
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Departures</h2>
          <GuestList
            rows={departures.map((r) => ({ id: r.id, name: r.guest.name, room: roomLabel(r) }))}
            empty="No departures due today."
          />
        </Card>
      </section>
    </div>
  );
}

function GuestList({
  rows,
  empty,
}: {
  rows: { id: string; name: string; room: string }[];
  empty: string;
}) {
  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <ul className="divide-y divide-border">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center justify-between py-2.5">
          <span className="text-sm font-medium">{r.name}</span>
          <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            Room {r.room}
          </span>
        </li>
      ))}
    </ul>
  );
}

function TodaySkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-28 animate-pulse rounded bg-muted" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
