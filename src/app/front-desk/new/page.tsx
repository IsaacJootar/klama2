import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { NewBookingForm } from "./new-booking-form";

export default function NewBookingPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string; guest?: string }>;
}) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <BookingFormLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function BookingFormLoader({
  searchParams,
}: {
  searchParams: Promise<{ room?: string; guest?: string }>;
}) {
  await connection();
  const { room: preselectRoomId, guest: guestId } = await searchParams;

  const preGuest = guestId
    ? await prisma.guest.findUnique({
        where: { id: guestId },
        select: { id: true, name: true, phone: true, email: true, idType: true, idDocument: true },
      })
    : null;

  const roomTypes = await prisma.roomType.findMany({
    include: {
      rooms: {
        where: { status: { not: "out_of_service" } },
        include: {
          // All bookings on this room come through the join (primary + extra rooms).
          reservationRooms: {
            where: { reservation: { status: { in: ["booked", "checked_in"] } } },
            select: { reservation: { select: { checkIn: true, checkOut: true } } },
          },
        },
        orderBy: { number: "asc" },
      },
    },
    orderBy: { baseRate: "asc" },
  });

  return (
    <NewBookingForm
      preselectRoomId={preselectRoomId}
      preGuest={preGuest ?? undefined}
      roomTypes={roomTypes.map((t) => ({
        id: t.id,
        name: t.name,
        baseRate: t.baseRate,
        intlRate: t.intlRate,
        capacity: t.capacity,
        rooms: t.rooms.map((r) => ({
          id: r.id,
          number: r.number,
          busy: r.reservationRooms.map((rr) => ({
            from: rr.reservation.checkIn.toISOString(),
            to: rr.reservation.checkOut.toISOString(),
          })),
        })),
      }))}
    />
  );
}

function FormSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <div className="h-48 animate-pulse rounded-xl bg-muted" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-40 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        </div>
        <div className="h-96 animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}
