import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { cn, naira } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { invoiceStatusMeta, invoiceTotals } from "@/lib/invoice";
import { getCurrentUser } from "@/lib/current-user";
import { canUse } from "@/lib/permissions";
import { ShiftCard, type ShiftInfo } from "./shift-card";

type Filter = "open" | "settled" | "all";

const TABS: { key: Filter; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "settled", label: "Settled" },
  { key: "all", label: "All" },
];

function dayRange(d = new Date()) {
  const start = new Date(d);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

export default function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Billing</h1>
        <div className="flex items-center gap-4">
          <Link
            href="/expenses"
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Expenses
          </Link>
          <Suspense fallback={null}>
            <PaymentSettingsLink />
          </Suspense>
        </div>
      </header>
      <Suspense fallback={<BillingSkeleton />}>
        <InvoiceList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

// Payment-gateway settings are configuration — only managers see the link.
async function PaymentSettingsLink() {
  const user = await getCurrentUser();
  if (!user || !canUse(user.role, "admin")) return null;
  return (
    <Link
      href="/settings/payments"
      className="text-sm font-medium text-muted-foreground hover:text-foreground"
    >
      Payment settings
    </Link>
  );
}

async function InvoiceList({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  await connection();
  const { filter: raw } = await searchParams;
  const filter: Filter = (["settled", "all"] as const).includes(raw as never)
    ? (raw as Filter)
    : "open";

  const where: Prisma.InvoiceWhereInput =
    filter === "all" ? {} : { status: filter };

  const { start, end } = dayRange();

  const [invoices, openInvoices, paymentsToday, currentShift] = await Promise.all([
    prisma.invoice.findMany({
      where,
      include: { guest: true, items: true, payments: true, reservation: { include: { room: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.invoice.findMany({ where: { status: "open" }, include: { items: true, payments: true } }),
    prisma.payment.findMany({ where: { paidAt: { gte: start, lt: end } }, select: { amount: true } }),
    prisma.cashierShift.findFirst({
      where: { closedAt: null },
      orderBy: { openedAt: "desc" },
      include: { user: true },
    }),
  ]);

  let shiftInfo: ShiftInfo = { open: false };
  if (currentShift) {
    const cashSinceOpen = await prisma.payment.findMany({
      where: { method: "cash", paidAt: { gte: currentShift.openedAt } },
      select: { amount: true },
    });
    shiftInfo = {
      open: true,
      openedAt: currentShift.openedAt.toISOString(),
      openingFloat: currentShift.openingFloat,
      expectedCash: currentShift.openingFloat + cashSinceOpen.reduce((s, p) => s + p.amount, 0),
      cashierName: currentShift.user.name,
    };
  }

  const outstanding = openInvoices.reduce((sum, inv) => {
    const { balance } = invoiceTotals(inv.items, inv.payments);
    return sum + Math.max(0, balance);
  }, 0);
  const collectedToday = paymentsToday.reduce((s, p) => s + p.amount, 0);

  return (
    <div className="space-y-5">
      <ShiftCard shift={shiftInfo} />

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatCard
          tone={outstanding > 0 ? "red" : "slate"}
          label="Outstanding"
          value={naira(outstanding)}
          sub="across open invoices"
        />
        <StatCard tone="green" label="Collected today" value={naira(collectedToday)} sub="payments received" />
      </section>

      <nav className="flex gap-2">
        {TABS.map((t) => {
          const active = t.key === filter;
          const href = t.key === "open" ? "/billing" : `/billing?filter=${t.key}`;
          return (
            <Link
              key={t.key}
              href={href}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "bg-brand-600 text-white"
                  : "border border-border bg-surface text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {invoices.length === 0 ? (
        <Card className="py-14 text-center text-sm text-muted-foreground">No invoices here.</Card>
      ) : (
        <ul className="space-y-3">
          {invoices.map((inv) => {
            const { charges, balance } = invoiceTotals(inv.items, inv.payments);
            const meta = invoiceStatusMeta(inv.status);
            return (
              <li key={inv.id}>
                <Link href={`/billing/${inv.id}`}>
                  <Card className="flex items-center justify-between gap-3 transition-colors hover:bg-muted">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{inv.guest.name}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {inv.reservation?.room ? `Room ${inv.reservation.room.number} · ` : ""}
                        {naira(charges)} charged
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <span className={cn("text-sm font-semibold", balance > 0 ? "text-red-600" : "text-muted-foreground")}>
                        {balance > 0 ? `${naira(balance)} due` : "Paid"}
                      </span>
                    </div>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function BillingSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-[72px] animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
