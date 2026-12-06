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

export default function FrontDeskPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Front desk</h1>
        <Link href="/front-desk/new">
          <Button size="md">New booking</Button>
        </Link>
      </header>

      <Suspense fallback={<ListSkeleton />}>
        <ReservationList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ReservationList({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  await connection();
  const { filter: raw } = await searchParams;
  const filter: Filter = (["arrivals", "departures", "departed"] as const).includes(raw as never)
    ? (raw as Filter)
    : "active";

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

  const reservations = await prisma.reservation.findMany({
    where,
    include: {
      guest: true,
      room: { include: { roomType: true } },
      invoice: { include: { items: true, payments: true } },
    },
    orderBy,
  });

  return (
    <div className="space-y-4">
      <nav className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const active = t.key === filter;
          const href = t.key === "active" ? "/front-desk" : `/front-desk?filter=${t.key}`;
          return (
            <Link
              key={t.key}
              href={href}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "bg-brand-600 text-white"
                  : "border border-border bg-surface text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {reservations.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-14 text-center">
          <p className="text-sm text-muted-foreground">{EMPTY[filter]}</p>
          {filter === "active" && (
            <Link href="/front-desk/new">
              <Button>Create the first booking</Button>
            </Link>
          )}
        </Card>
      ) : (
        <ul className="space-y-3">
          {reservations.map((r) => {
            const meta = STATUS_META[r.status as ReservationStatus] ?? STATUS_META.booked;
            const totals = r.invoice ? invoiceTotals(r.invoice.items, r.invoice.payments) : null;
            const pay = totals ? PAYMENT_STATE[paymentState(totals.charges, totals.paid)] : null;
            const nights = nightsBetween(r.checkIn, r.checkOut);
            return (
              <li key={r.id}>
                <Card className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{r.guest.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        #{displayRef(r)}
                        {r.guest.phone ? ` · ${r.guest.phone}` : ""}
                      </p>
                    </div>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </div>

                  <div className="text-sm text-muted-foreground">
                    <p>
                      Room {r.room?.number ?? "—"}
                      {r.room?.roomType ? ` · ${r.room.roomType.name}` : ""}
                    </p>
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
