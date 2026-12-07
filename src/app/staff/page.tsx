import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { roleLabel, roleTone } from "@/lib/roles";
import { getCurrentUser } from "@/lib/current-user";
import { StaffToast } from "./staff-toast";

export default function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; updated?: string }>;
}) {
  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Staff</h1>
        <Link href="/staff/new">
          <Button size="md">Add staff</Button>
        </Link>
      </header>
      <Suspense fallback={<StaffSkeleton />}>
        <StaffList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function StaffList({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; updated?: string }>;
}) {
  await connection();
  const { created, updated } = await searchParams;
  const [me, staff] = await Promise.all([
    getCurrentUser(),
    prisma.user.findMany({
      orderBy: [{ active: "desc" }, { name: "asc" }],
      select: { id: true, name: true, email: true, role: true, active: true },
    }),
  ]);

  return (
    <div className="space-y-2.5">
      <StaffToast created={created} updated={updated} />
      {staff.map((u) => (
        <Link key={u.id} href={`/staff/${u.id}`} className="block">
          <Card
            className={`flex items-center justify-between gap-3 transition-colors hover:border-brand-300 ${
              u.active ? "" : "opacity-60"
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate font-semibold">{u.name}</span>
                {me?.id === u.id && <span className="text-xs text-muted-foreground">(you)</span>}
              </div>
              <p className="truncate text-sm text-muted-foreground">{u.email}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {!u.active && <Badge tone="red">Inactive</Badge>}
              <Badge tone={roleTone(u.role)}>{roleLabel(u.role)}</Badge>
            </div>
          </Card>
        </Link>
      ))}
    </div>
  );
}

function StaffSkeleton() {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}
