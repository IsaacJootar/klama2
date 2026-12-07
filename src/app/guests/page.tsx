import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";

export default function GuestsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <div className="space-y-5">
      <header className="space-y-3">
        <Link href="/front-desk" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          ← Front desk
        </Link>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight">Guests</h1>
          <Link
            href="/guests/new"
            className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            New guest
          </Link>
        </div>
      </header>
      <Suspense fallback={<GuestsSkeleton />}>
        <GuestList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function GuestList({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await connection();
  const { q } = await searchParams;
  const query = (q ?? "").trim();

  const where: Prisma.GuestWhereInput = query
    ? { OR: [{ name: { contains: query } }, { phone: { contains: query } }, { email: { contains: query } }] }
    : {};

  const guests = await prisma.guest.findMany({
    where,
    orderBy: { name: "asc" },
    include: { _count: { select: { reservations: true } } },
  });

  return (
    <div className="space-y-4">
      {/* Search (plain GET form — no JS needed) */}
      <form className="flex gap-2">
        <Input name="q" defaultValue={query} placeholder="Search name, phone or email" aria-label="Search guests" />
        {query ? (
          <Link
            href="/guests"
            className="flex h-11 shrink-0 items-center rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground hover:bg-muted"
          >
            Clear
          </Link>
        ) : null}
      </form>

      {guests.length === 0 ? (
        <Card className="py-14 text-center text-sm text-muted-foreground">
          {query ? `No guests match "${query}".` : "No guests yet."}
        </Card>
      ) : (
        <div className="space-y-2.5">
          {guests.map((g) => (
            <Link key={g.id} href={`/guests/${g.id}`} className="block">
              <Card className="flex items-center justify-between gap-3 transition-colors hover:border-brand-300">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{g.name}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {g.phone || g.email || "No contact on file"}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {g._count.reservations} stay{g._count.reservations === 1 ? "" : "s"}
                </span>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function GuestsSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-11 animate-pulse rounded-lg bg-muted" />
      <div className="space-y-2.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
