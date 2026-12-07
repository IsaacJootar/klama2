import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { naira } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { invoiceTotals } from "@/lib/invoice";
import { STATUS_META, nightsBetween, fmtDate, displayRef, ID_TYPE_LABEL } from "@/lib/reservation";
import { GuestToast } from "../guest-toast";

export default function GuestProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ updated?: string }>;
}) {
  return (
    <div className="space-y-5">
      <Link href="/guests" className="text-sm font-medium text-muted-foreground hover:text-foreground">
        ← Guests
      </Link>
      <Suspense fallback={<ProfileSkeleton />}>
        <Profile params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Profile({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ updated?: string }>;
}) {
  await connection();
  const { id } = await params;
  const { updated } = await searchParams;

  const guest = await prisma.guest.findUnique({
    where: { id },
    include: {
      reservations: {
        orderBy: { checkIn: "desc" },
        include: { rooms: { include: { room: true } }, room: true },
      },
      invoices: { include: { items: true, payments: true } },
    },
  });
  if (!guest) notFound();

  const totalPaid = guest.invoices.reduce(
    (s, inv) => s + inv.payments.reduce((p, x) => p + x.amount, 0),
    0,
  );
  const outstanding = guest.invoices.reduce((s, inv) => {
    const { balance } = invoiceTotals(inv.items, inv.payments);
    return s + (inv.status === "open" ? Math.max(0, balance) : 0);
  }, 0);
  const totalNights = guest.reservations
    .filter((r) => r.status !== "cancelled")
    .reduce((s, r) => s + nightsBetween(r.checkIn, r.checkOut), 0);

  const idOnFile = guest.idType
    ? `${ID_TYPE_LABEL[guest.idType] ?? guest.idType}${guest.idDocument ? ` · ${guest.idDocument}` : ""}`
    : null;

  return (
    <div className="space-y-6">
      <GuestToast updated={updated} />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{guest.name}</h1>
        <div className="flex items-center gap-2">
          <Link
            href={`/guests/${guest.id}/edit`}
            className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            Edit
          </Link>
          <Link
            href={`/front-desk/new?guest=${guest.id}`}
            className="rounded-lg border border-brand-600 px-3 py-1.5 text-sm font-medium text-brand-700 hover:bg-brand-50"
          >
            New booking
          </Link>
        </div>
      </header>

      {/* Contact & ID */}
      <Card className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
        <Detail label="Phone" value={guest.phone} />
        <Detail label="Email" value={guest.email} />
        <Detail label="ID on file" value={idOnFile} />
        <Detail label="Guest since" value={fmtDate(guest.createdAt)} />
      </Card>

      {/* Totals */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard tone="brand" label="Stays" value={guest.reservations.length} sub={`${totalNights} night(s)`} />
        <StatCard tone="green" label="Total paid" value={naira(totalPaid)} sub="across all invoices" />
        <StatCard
          tone={outstanding > 0 ? "red" : "slate"}
          label="Outstanding"
          value={naira(outstanding)}
          sub="unpaid balances"
        />
      </section>

      {/* Stay history */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground">Stay history</h2>
        {guest.reservations.length === 0 ? (
          <Card className="py-10 text-center text-sm text-muted-foreground">No stays yet.</Card>
        ) : (
          <div className="space-y-2.5">
            {guest.reservations.map((r) => {
              const meta = STATUS_META[r.status as keyof typeof STATUS_META] ?? STATUS_META.booked;
              const numbers = r.rooms.length
                ? r.rooms.map((x) => x.room.number)
                : r.room
                  ? [r.room.number]
                  : [];
              const nights = nightsBetween(r.checkIn, r.checkOut);
              return (
                <Card key={r.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold">{displayRef(r)}</span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {fmtDate(r.checkIn)} → {fmtDate(r.checkOut)} · {nights} night{nights === 1 ? "" : "s"}
                    </p>
                  </div>
                  <span className="shrink-0 text-right text-sm text-muted-foreground">
                    {numbers.length ? `Room ${numbers.join(", ")}` : "—"}
                  </span>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate">{value || "—"}</p>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-40 animate-pulse rounded bg-muted" />
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
