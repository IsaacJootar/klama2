import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { naira } from "@/lib/utils";
import { ROOM_STATUS_ORDER, roomStatusMeta } from "@/lib/room";
import { getCurrentUser } from "@/lib/current-user";
import { canUse } from "@/lib/permissions";
import { RoomActions } from "./room-actions";

export default function RoomsPage() {
  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Rooms</h1>
        <div className="flex items-center gap-2">
          <Link href="/rooms/housekeeping">
            <Button variant="secondary" size="md">Housekeeping</Button>
          </Link>
          <Link href="/rooms/calendar">
            <Button variant="secondary" size="md">Calendar</Button>
          </Link>
          <Suspense fallback={null}>
            <ManageLink />
          </Suspense>
        </div>
      </header>
      <Suspense fallback={<BoardSkeleton />}>
        <RoomBoard />
      </Suspense>
    </div>
  );
}

// Room/rate setup is configuration — only managers see it.
async function ManageLink() {
  const user = await getCurrentUser();
  if (!user || !canUse(user.role, "admin")) return null;
  return (
    <Link href="/rooms/manage">
      <Button variant="secondary" size="md">Manage</Button>
    </Link>
  );
}

async function RoomBoard() {
  await connection();

  // Only front-desk roles can turn a free room into a booking.
  const user = await getCurrentUser();
  const canBook = !!user && canUse(user.role, "front-desk");

  const rooms = await prisma.room.findMany({
    include: {
      roomType: true,
      // The in-house guest may hold this room as a primary or extra room.
      reservationRooms: {
        where: { reservation: { status: "checked_in" } },
        include: { reservation: { include: { guest: true } } },
        take: 1,
      },
    },
    orderBy: [{ number: "asc" }],
  });

  if (rooms.length === 0) {
    return (
      <Card className="py-14 text-center text-sm text-muted-foreground">
        No rooms yet.
      </Card>
    );
  }

  // Summary counts by status.
  const counts = new Map<string, number>();
  for (const r of rooms) counts.set(r.status, (counts.get(r.status) ?? 0) + 1);

  // Group by room type, preserving rate/capacity.
  const groups = new Map<
    string,
    { name: string; rate: number; capacity: number; rooms: typeof rooms }
  >();
  for (const r of rooms) {
    const g = groups.get(r.roomTypeId);
    if (g) g.rooms.push(r);
    else
      groups.set(r.roomTypeId, {
        name: r.roomType.name,
        rate: r.roomType.baseRate,
        capacity: r.roomType.capacity,
        rooms: [r],
      });
  }

  return (
    <div className="space-y-6">
      {/* Status summary */}
      <div className="flex flex-wrap gap-2">
        {ROOM_STATUS_ORDER.filter((s) => counts.get(s)).map((s) => {
          const meta = roomStatusMeta(s);
          return (
            <span
              key={s}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium"
            >
              <Badge tone={meta.tone}>{counts.get(s)}</Badge>
              <span className="text-muted-foreground">{meta.label}</span>
            </span>
          );
        })}
      </div>

      {/* Room groups */}
      {[...groups.values()].map((g) => (
        <section key={g.name} className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold">{g.name}</h2>
            <span className="text-xs text-muted-foreground">
              {naira(g.rate)}/night · sleeps {g.capacity}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {g.rooms.map((r) => {
              const meta = roomStatusMeta(r.status);
              const occupant = r.reservationRooms[0]?.reservation.guest.name;
              return (
                <Card key={r.id} className="flex flex-col gap-2">
                  <div className="flex items-start justify-between">
                    <span className="text-lg font-bold tracking-tight">{r.number}</span>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {occupant ?? " "}
                  </p>
                  <RoomActions roomId={r.id} status={r.status} />
                  {canBook && r.status !== "occupied" && r.status !== "out_of_service" && (
                    <Link
                      href={`/front-desk/new?room=${r.id}`}
                      className="rounded-lg border border-brand-600 px-2 py-1 text-center text-xs font-medium text-brand-700 hover:bg-brand-50"
                    >
                      Book
                    </Link>
                  )}
                </Card>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function BoardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-7 w-64 animate-pulse rounded bg-muted" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
