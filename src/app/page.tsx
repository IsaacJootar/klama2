import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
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

async function TodayContent() {
  await connection(); // request-time render: reads the clock and the live DB
  const { start, end } = dayRange();

  const [arrivals, departures, inHouse, rooms, paymentsToday, openInvoices] = await Promise.all([
    prisma.reservation.findMany({
      where: { status: "booked", checkIn: { gte: start, lt: end } },
      include: { guest: true, room: true },
      orderBy: { checkIn: "asc" },
    }),
    prisma.reservation.findMany({
      where: { status: "checked_in", checkOut: { gte: start, lt: end } },
      include: { guest: true, room: true },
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
        <Stat label="Arrivals" value={arrivals.length} hint="expected today" />
        <Stat label="Departures" value={departures.length} hint="due to check out" />
        <Stat label="In house" value={inHouse} hint="guests staying" />
        <Stat label="Rooms" value={`${occupied}/${totalRooms}`} hint={`${ready} ready to sell`} />
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Stat label="Payments today" value={naira(todayRevenue)} hint="money received" accent />
        <Stat label="Outstanding" value={naira(outstanding)} hint="unpaid invoice balances" />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Arrivals</h2>
          <GuestList
            rows={arrivals.map((r) => ({ id: r.id, name: r.guest.name, room: r.room?.number ?? "—" }))}
            empty="No arrivals expected today."
          />
        </Card>
        <Card>
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Departures</h2>
          <GuestList
            rows={departures.map((r) => ({ id: r.id, name: r.guest.name, room: r.room?.number ?? "—" }))}
            empty="No departures due today."
          />
        </Card>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string | number;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <Card className={accent ? "border-brand-200 bg-brand-50" : undefined}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-bold tracking-tight ${accent ? "text-brand-800" : ""}`}>
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </Card>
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
