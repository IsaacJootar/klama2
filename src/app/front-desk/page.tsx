import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { cn, naira } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  STATUS_META,
  fmtDate,
  nightsBetween,
  displayRef,
  type ReservationStatus,
} from "@/lib/reservation";
import { invoiceTotals, paymentState, PAYMENT_STATE } from "@/lib/invoice";
import { RowActions } from "./row-actions";
import { FilterBar } from "./filter-bar";
import { BookedToast } from "./booked-toast";

type SP = { filter?: string; q?: string; pay?: string; booked?: string; rooms?: string; checkedIn?: string };

type Filter = "active" | "arrivals" | "departures" | "departed";

const TABS: { key: Filter; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "arrivals", label: "Arrivals" },
  { key: "departures", label: "Departures" },
  { key: "departed", label: "Checked out" },
];

const EMPTY: Record<Filter, string> = {
  active: "No active bookings yet.",
  arrivals: "No arrivals expected today.",
  departures: "No departures due today.",
  departed: "No one has checked out yet.",
};

function dayRange(d = new Date()) {
  const start = new Date(d);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

export default function FrontDeskPage({ searchParams }: { searchParams: Promise<SP> }) {
  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Front desk</h1>
        <div className="flex items-center gap-3">
          <Link href="/guests" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            Guests
          </Link>
          <Link href="/front-desk/new">
            <Button size="md">New booking</Button>
          </Link>
        </div>
      </header>

      <Suspense fallback={<ListSkeleton />}>
        <ReservationList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ReservationList({ searchParams }: { searchParams: Promise<SP> }) {
  await connection();
  const { filter: raw, q: rawQ, pay: rawPay, booked, rooms: bookedRooms, checkedIn } = await searchParams;
  const filter: Filter = (["arrivals", "departures", "departed"] as const).includes(raw as never)
    ? (raw as Filter)
    : "active";
  const q = (rawQ ?? "").trim();
  const pay = rawPay === "paid" || rawPay === "pending" ? rawPay : "any";

  const { start, end } = dayRange();
  let where: Prisma.ReservationWhereInput;
  let orderBy: Prisma.ReservationOrderByWithRelationInput[];

  if (filter === "arrivals") {
    where = { status: "booked", checkIn: { gte: start, lt: end } };
    orderBy = [{ checkIn: "asc" }];
  } else if (filter === "departures") {
    where = { status: "checked_in", checkOut: { gte: start, lt: end } };
    orderBy = [{ checkOut: "asc" }];
  } else if (filter === "departed") {
    where = { status: "checked_out" };
    orderBy = [{ checkOut: "desc" }];
  } else {
    where = { status: { in: ["booked", "checked_in"] } };
    orderBy = [{ status: "asc" }, { checkIn: "asc" }];
  }

  // Search spans guest name, phone and the booking reference, within the tab.
  if (q) {
    where.OR = [
      { guest: { name: { contains: q } } },
      { guest: { phone: { contains: q } } },
      { reference: { contains: q } },
    ];
  }

  // Live counts per tab (unaffected by search / payment filter).
  const [cActive, cArrivals, cDepartures, cDeparted, rows] = await Promise.all([
    prisma.reservation.count({ where: { status: { in: ["booked", "checked_in"] } } }),
    prisma.reservation.count({ where: { status: "booked", checkIn: { gte: start, lt: end } } }),
    prisma.reservation.count({ where: { status: "checked_in", checkOut: { gte: start, lt: end } } }),
    prisma.reservation.count({ where: { status: "checked_out" } }),
    prisma.reservation.findMany({
      where,
      include: {
        guest: true,
        room: { include: { roomType: true } },
        rooms: { include: { room: { include: { roomType: true } } } },
        invoice: { include: { items: true, payments: true } },
      },
      orderBy,
    }),
  ]);

  const counts: Record<Filter, number> = {
    active: cActive,
    arrivals: cArrivals,
    departures: cDepartures,
    departed: cDeparted,
  };

  // Payment filter is derived from the live balance, so it is applied here.
  const reservations = rows.filter((r) => {
    if (pay === "any") return true;
    const t = r.invoice ? invoiceTotals(r.invoice.items, r.invoice.payments) : null;
    const st = t ? paymentState(t.charges, t.paid) : "none";
    return pay === "paid" ? st === "paid" : st === "due" || st === "part";
  });

  const filtering = q !== "" || pay !== "any";

  return (
    <div className="space-y-4">
      <BookedToast reference={booked} rooms={bookedRooms} checkedIn={checkedIn} />
      <nav className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const active = t.key === filter;
          const href = t.key === "active" ? "/front-desk" : `/front-desk?filter=${t.key}`;
          return (
            <Link
              key={t.key}
              href={href}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "bg-brand-600 text-white"
                  : "border border-border bg-surface text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              <span
                className={cn(
                  "rounded-full px-1.5 text-xs tabular-nums",
                  active ? "bg-white/25" : "bg-muted text-muted-foreground",
                )}
              >
                {counts[t.key]}
              </span>
            </Link>
          );
        })}
      </nav>

      <FilterBar filter={filter} q={q} pay={pay} />

      {reservations.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-14 text-center">
          <p className="text-sm text-muted-foreground">
            {filtering ? "No reservations match your search." : EMPTY[filter]}
          </p>
          {filtering ? (
            <Link
              href={filter === "active" ? "/front-desk" : `/front-desk?filter=${filter}`}
              className="text-sm font-medium text-brand-700 hover:underline"
            >
              Clear filters
            </Link>
          ) : (
            filter === "active" && (
              <Link href="/front-desk/new">
                <Button>Create the first booking</Button>
              </Link>
            )
          )}
        </Card>
      ) : (
        <ul className="space-y-3">
          {reservations.map((r) => {
            const meta = STATUS_META[r.status as ReservationStatus] ?? STATUS_META.booked;
            const totals = r.invoice ? invoiceTotals(r.invoice.items, r.invoice.payments) : null;
            const pay = totals ? PAYMENT_STATE[paymentState(totals.charges, totals.paid)] : null;
            const nights = nightsBetween(r.checkIn, r.checkOut);
            const roomList = r.rooms.length
              ? r.rooms.map((rr) => rr.room)
              : r.room
                ? [r.room]
                : [];
            const roomLabel =
              roomList.length === 0
                ? "No room"
                : roomList.length === 1
                  ? `Room ${roomList[0].number} · ${roomList[0].roomType.name}`
                  : `Rooms ${roomList.map((x) => x.number).join(", ")} · ${roomList.length} rooms`;
            return (
              <li key={r.id}>
                <Card className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/guests/${r.guest.id}`}
                        className="block truncate font-semibold hover:text-brand-700 hover:underline"
                      >
                        {r.guest.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        #{displayRef(r)}
                        {r.guest.phone ? ` · ${r.guest.phone}` : ""}
                      </p>
                    </div>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </div>

                  <div className="text-sm text-muted-foreground">
                    <p>{roomLabel}</p>
                    <p className="mt-0.5">
                      {fmtDate(r.checkIn)} → {fmtDate(r.checkOut)} · {nights}n
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                    <div className="flex min-w-0 items-center gap-2">
                      {pay && <Badge tone={pay.tone}>{pay.label}</Badge>}
                      {totals && totals.charges > 0 && (
                        <span className="truncate text-sm font-semibold tabular-nums">
                          {naira(totals.charges)}
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {r.invoice && (
                        <Link
                          href={`/billing/${r.invoice.id}`}
                          className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-brand-700 hover:bg-brand-50"
                        >
                          View
                        </Link>
                      )}
                      <RowActions reservationId={r.id} status={r.status} />
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="h-[72px] animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}
