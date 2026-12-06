import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { MENU_CATEGORIES } from "@/lib/menu";
import { OrderForm } from "./order-form";

export default function NewOrderPage() {
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">New order</h1>
        <Link href="/restaurant" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          Cancel
        </Link>
      </header>
      <Suspense fallback={<OrderSkeleton />}>
        <OrderLoader />
      </Suspense>
    </div>
  );
}

async function OrderLoader() {
  await connection();

  const [items, folios] = await Promise.all([
    prisma.menuItem.findMany({ where: { isAvailable: true }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
    prisma.invoice.findMany({
      where: { status: "open", reservation: { status: "checked_in" } },
      include: { guest: true, reservation: { include: { room: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const groups = MENU_CATEGORIES.map((c) => ({
    label: c.label,
    items: items.filter((i) => i.category === c.key).map((i) => ({ id: i.id, name: i.name, price: i.price })),
  }));

  const destinations = folios.map((f) => ({
    invoiceId: f.id,
    label: `${f.guest.name}${f.reservation?.room ? ` · Room ${f.reservation.room.number}` : ""}`,
  }));

  return <OrderForm groups={groups} destinations={destinations} />;
}

function OrderSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}
