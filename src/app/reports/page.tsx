import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { naira } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { invoiceTotals } from "@/lib/invoice";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
function startOfMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}
function monthLabel() {
  return new Date().toLocaleDateString("en-NG", { month: "long", year: "numeric" });
}

export default function ReportsPage() {
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
        <p className="text-sm text-muted-foreground">Closeout &amp; performance</p>
      </header>
      <Suspense fallback={<ReportsSkeleton />}>
        <Closeout />
      </Suspense>
    </div>
  );
}

async function Closeout() {
  await connection();
  const today = startOfToday();
  const month = startOfMonth();

  const [paymentsToday, paymentsMonth, openInvoices, rooms] = await Promise.all([
    prisma.payment.findMany({ where: { paidAt: { gte: today } }, select: { amount: true } }),
    prisma.payment.findMany({ where: { paidAt: { gte: month } }, select: { amount: true } }),
    prisma.invoice.findMany({ where: { status: "open" }, include: { items: true, payments: true } }),
    prisma.room.findMany({ select: { status: true } }),
  ]);

  const [expensesToday, expensesMonth] = await Promise.all([
    prisma.expense.aggregate({ _sum: { amount: true }, where: { spentAt: { gte: today } } }),
    prisma.expense.aggregate({ _sum: { amount: true }, where: { spentAt: { gte: month } } }),
  ]);

  const collectedToday = paymentsToday.reduce((s, p) => s + p.amount, 0);
  const collectedMonth = paymentsMonth.reduce((s, p) => s + p.amount, 0);
  const spentToday = expensesToday._sum.amount ?? 0;
  const spentMonth = expensesMonth._sum.amount ?? 0;

  const outstanding = openInvoices.reduce((sum, inv) => {
    const { balance } = invoiceTotals(inv.items, inv.payments);
    return sum + Math.max(0, balance);
  }, 0);

  const totalRooms = rooms.length;
  const occupied = rooms.filter((r) => r.status === "occupied").length;
  const occupancyPct = totalRooms ? Math.round((occupied / totalRooms) * 100) : 0;

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground">Today</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatCard tone="green" label="Collected" value={naira(collectedToday)} sub="payments today" />
          <StatCard tone="amber" label="Expenses" value={naira(spentToday)} sub="spent today" />
          <StatCard
            tone="brand"
            label="Net"
            value={naira(collectedToday - spentToday)}
            sub="collected − expenses"
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground">{monthLabel()}</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatCard tone="green" label="Collected" value={naira(collectedMonth)} sub="month to date" />
          <StatCard tone="amber" label="Expenses" value={naira(spentMonth)} sub="month to date" />
          <StatCard
            tone="brand"
            label="Net"
            value={naira(collectedMonth - spentMonth)}
            sub="collected − expenses"
          />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatCard
          tone={outstanding > 0 ? "red" : "slate"}
          label="Outstanding"
          value={naira(outstanding)}
          sub="unpaid invoice balances"
        />
        <StatCard
          tone="slate"
          label="Occupancy now"
          value={`${occupied}/${totalRooms}`}
          sub={`${occupancyPct}% of rooms occupied`}
        />
      </section>
    </div>
  );
}

function ReportsSkeleton() {
  return (
    <div className="space-y-6">
      {Array.from({ length: 2 }).map((_, s) => (
        <div key={s} className="space-y-3">
          <div className="h-4 w-24 animate-pulse rounded bg-muted" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
