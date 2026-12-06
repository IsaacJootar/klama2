import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { naira } from "@/lib/utils";
import { OrderActions } from "./order-actions";

const ORDER_STATUS: Record<string, { label: string; tone: "amber" | "blue" | "green" | "neutral" | "red" }> = {
  open: { label: "Open", tone: "amber" },
  sent: { label: "Sent", tone: "blue" },
  served: { label: "Served", tone: "green" },
  paid: { label: "Paid", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "red" },
};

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
    include: {
      invoice: { include: { guest: true, reservation: { include: { room: true } } } },
      items: { include: { menuItem: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  if (orders.length === 0) {
    return (
      <Card className="py-14 text-center text-sm text-muted-foreground">No open orders.</Card>
    );
  }

  return (
    <ul className="space-y-3">
      {orders.map((o) => {
        const meta = ORDER_STATUS[o.status] ?? ORDER_STATUS.open;
        const summary = o.items.map((i) => `${i.qty}× ${i.menuItem.name}`).join(", ");
        const room = o.invoice?.reservation?.room?.number;
        return (
          <li key={o.id}>
            <Card className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {o.invoice?.guest.name ?? "Walk-in"}
                    {room ? <span className="font-normal text-muted-foreground"> · Room {room}</span> : null}
                  </p>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">{summary}</p>
                </div>
                <Badge tone={meta.tone}>{meta.label}</Badge>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
                <span className="font-semibold tabular-nums">{naira(o.total)}</span>
                <OrderActions orderId={o.id} status={o.status} />
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
  );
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
