import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { NewBookingForm } from "./new-booking-form";

export default function NewBookingPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string }>;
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
  searchParams: Promise<{ room?: string }>;
}) {
  await connection();
  const { room: preselectRoomId } = await searchParams;
  const rooms = await prisma.room.findMany({
    where: { status: { not: "out_of_service" } },
    include: {
      roomType: true,
      reservations: {
        where: { status: { in: ["booked", "checked_in"] } },
        select: { checkIn: true, checkOut: true },
      },
    },
    orderBy: { number: "asc" },
  });

  return (
    <NewBookingForm
      preselectRoomId={preselectRoomId}
      rooms={rooms.map((r) => ({
        id: r.id,
        number: r.number,
        type: r.roomType.name,
        rate: r.roomType.baseRate,
        busy: r.reservations.map((v) => ({
          from: v.checkIn.toISOString(),
          to: v.checkOut.toISOString(),
        })),
      }))}
    />
  );
}

function FormSkeleton() {
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="h-8 w-40 animate-pulse rounded bg-muted" />
      <Card>
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-11 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      </Card>
    </div>
  );
}
