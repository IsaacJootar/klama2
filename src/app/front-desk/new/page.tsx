import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { NewBookingForm } from "./new-booking-form";

export default function NewBookingPage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <BookingFormLoader />
    </Suspense>
  );
}

async function BookingFormLoader() {
  await connection();
  const rooms = await prisma.room.findMany({
    where: { status: "ready" },
    include: { roomType: true },
    orderBy: { number: "asc" },
  });

  return (
    <NewBookingForm
      rooms={rooms.map((r) => ({
        id: r.id,
        number: r.number,
        type: r.roomType.name,
        rate: r.roomType.baseRate,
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
