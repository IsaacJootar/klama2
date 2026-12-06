import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { STATUS_META, fmtDate, type ReservationStatus } from "@/lib/reservation";
import { RowActions } from "./row-actions";

export default function FrontDeskPage() {
  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Front desk</h1>
        <Link href="/front-desk/new">
          <Button size="md">New booking</Button>
        </Link>
      </header>

      <Suspense fallback={<ListSkeleton />}>
        <ReservationList />
      </Suspense>
    </div>
  );
}

async function ReservationList() {
  await connection();

  const reservations = await prisma.reservation.findMany({
    where: { status: { in: ["booked", "checked_in"] } },
    include: { guest: true, room: true },
    orderBy: [{ status: "asc" }, { checkIn: "asc" }],
  });

  if (reservations.length === 0) {
    return (
      <Card className="flex flex-col items-center gap-3 py-14 text-center">
        <p className="text-sm text-muted-foreground">No active bookings yet.</p>
        <Link href="/front-desk/new">
          <Button>Create the first booking</Button>
        </Link>
      </Card>
    );
  }

  return (
    <ul className="space-y-3">
      {reservations.map((r) => {
        const meta = STATUS_META[r.status as ReservationStatus] ?? STATUS_META.booked;
        return (
          <li key={r.id}>
            <Card className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{r.guest.name}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Room {r.room?.number ?? "—"} · {fmtDate(r.checkIn)} – {fmtDate(r.checkOut)}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <Badge tone={meta.tone}>{meta.label}</Badge>
                <RowActions reservationId={r.id} status={r.status} />
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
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
