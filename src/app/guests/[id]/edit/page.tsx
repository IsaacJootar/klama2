import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { EditGuestForm } from "./edit-guest-form";

export default function EditGuestPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="space-y-5">
      <Suspense fallback={<EditSkeleton />}>
        <EditGuest params={params} />
      </Suspense>
    </div>
  );
}

async function EditGuest({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  const guest = await prisma.guest.findUnique({ where: { id } });
  if (!guest) notFound();

  return (
    <div className="space-y-5">
      <Link
        href={`/guests/${guest.id}`}
        className="text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        ← {guest.name}
      </Link>
      <h1 className="text-2xl font-bold tracking-tight">Edit guest</h1>
      <EditGuestForm
        guest={{
          id: guest.id,
          name: guest.name,
          phone: guest.phone,
          email: guest.email,
          idType: guest.idType,
          idDocument: guest.idDocument,
        }}
      />
    </div>
  );
}

function EditSkeleton() {
  return (
    <div className="space-y-5">
      <div className="h-4 w-24 animate-pulse rounded bg-muted" />
      <div className="h-8 w-40 animate-pulse rounded bg-muted" />
      <div className="h-80 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
