import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function RestaurantPage() {
  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Restaurant</h1>
        <div className="flex gap-2">
          <Link href="/restaurant/menu">
            <Button variant="secondary" size="md">Menu</Button>
          </Link>
          <Link href="/restaurant/new">
            <Button size="md">New order</Button>
          </Link>
        </div>
      </header>
      <Suspense fallback={<OrdersSkeleton />}>
        <OrdersList />
      </Suspense>
    </div>
  );
}

async function OrdersList() {
  await connection();
  const orders = await prisma.order.findMany({
    where: { status: { in: ["open", "sent", "served"] } },
    include: { invoice: { include: { guest: true } }, items: true },
    orderBy: { createdAt: "desc" },
  });

  if (orders.length === 0) {
    return (
      <Card className="py-14 text-center text-sm text-muted-foreground">No open orders.</Card>
    );
  }

  return <p className="text-sm text-muted-foreground">{orders.length} order(s).</p>;
}

function OrdersSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 2 }).map((_, i) => (
        <div key={i} className="h-[72px] animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}
