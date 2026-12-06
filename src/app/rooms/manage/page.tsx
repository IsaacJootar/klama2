import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { ManageRooms } from "./manage-rooms";

export default function ManageRoomsPage() {
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Manage rooms</h1>
        <Link href="/rooms" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          Back
        </Link>
      </header>
      <Suspense fallback={<ManageSkeleton />}>
        <ManageLoader />
      </Suspense>
    </div>
  );
}

async function ManageLoader() {
  await connection();
  const types = await prisma.roomType.findMany({
    include: { _count: { select: { rooms: true } } },
    orderBy: { name: "asc" },
  });

  return (
    <ManageRooms
      types={types.map((t) => ({
        id: t.id,
        name: t.name,
        rate: t.baseRate,
        capacity: t.capacity,
        rooms: t._count.rooms,
      }))}
    />
  );
}

function ManageSkeleton() {
  return (
    <div className="space-y-5">
      {Array.from({ length: 2 }).map((_, i) => (
        <Card key={i}>
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, j) => (
              <div key={j} className="h-11 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
