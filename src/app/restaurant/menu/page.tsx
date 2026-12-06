import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { MENU_CATEGORIES } from "@/lib/menu";
import { ManageMenu } from "./manage-menu";

export default function MenuPage() {
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Menu</h1>
        <Link href="/restaurant" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          Back
        </Link>
      </header>
      <Suspense fallback={<MenuSkeleton />}>
        <MenuLoader />
      </Suspense>
    </div>
  );
}

async function MenuLoader() {
  await connection();
  const items = await prisma.menuItem.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] });

  const groups = MENU_CATEGORIES.map((c) => ({
    label: c.label,
    items: items
      .filter((i) => i.category === c.key)
      .map((i) => ({ id: i.id, name: i.name, category: i.category, price: i.price, isAvailable: i.isAvailable })),
  }));

  return <ManageMenu groups={groups} />;
}

function MenuSkeleton() {
  return (
    <div className="space-y-4">
      <Card>
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-11 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      </Card>
    </div>
  );
}
