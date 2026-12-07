import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { EditStaffForm } from "./edit-staff-form";

export default function EditStaffPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <header className="space-y-1">
        <Link href="/staff" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          ← Staff
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Edit staff</h1>
      </header>
      <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-muted" />}>
        <EditStaffLoader params={params} />
      </Suspense>
    </div>
  );
}

async function EditStaffLoader({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const [me, user] = await Promise.all([
    getCurrentUser(),
    prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, role: true, active: true },
    }),
  ]);
  if (!user) notFound();

  return (
    <EditStaffForm
      id={user.id}
      name={user.name}
      email={user.email}
      role={user.role}
      active={user.active}
      isSelf={me?.id === user.id}
    />
  );
}
