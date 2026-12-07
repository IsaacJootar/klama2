import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { naira } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { Label, Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { invoiceTotals } from "@/lib/invoice";
import { categoryTone } from "@/lib/expense";
import { methodLabel } from "@/lib/payment";

function ymd(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}
function parseYmd(s?: string) {
  if (!s) return null;
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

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

export default function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
        <p className="text-sm text-muted-foreground">Closeout &amp; performance</p>
      </header>
      <Suspense fallback={<ReportsSkeleton />}>
        <Closeout />
      </Suspense>
      <Suspense fallback={<div className="h-56 animate-pulse rounded-xl bg-muted" />}>
        <RangeReport searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<div className="h-56 animate-pulse rounded-xl bg-muted" />}>
        <RevenueTrend />
      </Suspense>
      <Suspense fallback={<div className="h-56 animate-pulse rounded-xl bg-muted" />}>
        <MonthBreakdown />
      </Suspense>
    </div>
  );
}

function groupSum<T>(rows: T[], key: (r: T) => string, amt: (r: T) => number) {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + amt(r));
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

async function RangeReport({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await connection();
  const { from, to } = await searchParams;

  const start = parseYmd(from) ?? startOfMonth();
  start.setHours(0, 0, 0, 0);
  const endInput = parseYmd(to) ?? new Date();
  const end = new Date(endInput);
  end.setHours(23, 59, 59, 999);

  const [payments, expenses] = await Promise.all([
    prisma.payment.findMany({ where: { paidAt: { gte: start, lte: end } }, select: { amount: true } }),
    prisma.expense.findMany({ where: { spentAt: { gte: start, lte: end } }, select: { amount: true } }),
  ]);

  const collected = payments.reduce((s, p) => s + p.amount, 0);
  const spent = expenses.reduce((s, e) => s + e.amount, 0);

  const fromVal = ymd(start);
  const toVal = ymd(endInput);
  const qs = `from=${fromVal}&to=${toVal}`;
  const exportBtn =
    "rounded-lg border border-border px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground";

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-muted-foreground">Custom period</h2>
      <Card className="space-y-4">
        <form className="flex flex-wrap items-end gap-3">
          <div>
            <Label htmlFor="from">From</Label>
            <Input id="from" name="from" type="date" defaultValue={fromVal} />
          </div>
          <div>
            <Label htmlFor="to">To</Label>
            <Input id="to" name="to" type="date" defaultValue={toVal} />
          </div>
          <Button type="submit" size="md">Apply</Button>
        </form>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatCard tone="green" label="Collected" value={naira(collected)} sub={`${payments.length} payment${payments.length === 1 ? "" : "s"}`} />
          <StatCard tone="amber" label="Expenses" value={naira(spent)} sub={`${expenses.length} item${expenses.length === 1 ? "" : "s"}`} />
          <StatCard tone="brand" label="Net" value={naira(collected - spent)} sub="collected − expenses" />
        </div>

        <div className="flex flex-wrap gap-2">
          <a href={`/reports/export?type=payments&${qs}`} className={exportBtn}>Export payments CSV</a>
          <a href={`/reports/export?type=expenses&${qs}`} className={exportBtn}>Export expenses CSV</a>
        </div>
      </Card>
    </section>
  );
}

async function MonthBreakdown() {
  await connection();
  const month = startOfMonth();

  const [payments, expenses] = await Promise.all([
    prisma.payment.findMany({ where: { paidAt: { gte: month } }, select: { amount: true, method: true } }),
    prisma.expense.findMany({ where: { spentAt: { gte: month } }, select: { amount: true, category: true } }),
  ]);

  const revByMethod = groupSum(payments, (p) => p.method, (p) => p.amount);
  const expByCategory = groupSum(expenses, (e) => e.category, (e) => e.amount);
  const revMax = Math.max(1, ...revByMethod.map(([, v]) => v));
  const expMax = Math.max(1, ...expByCategory.map(([, v]) => v));

  return (
    <section className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <Card className="space-y-3">
        <h2 className="text-sm font-semibold">Revenue by method · {monthLabel()}</h2>
        {revByMethod.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No payments this month.</p>
        ) : (
          <ul className="space-y-2.5">
            {revByMethod.map(([method, amt]) => (
              <li key={method} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span>{methodLabel(method)}</span>
                  <span className="font-medium tabular-nums">{naira(amt)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-brand-500" style={{ width: `${(amt / revMax) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold">Expenses by category · {monthLabel()}</h2>
        {expByCategory.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No expenses this month.</p>
        ) : (
          <ul className="space-y-2.5">
            {expByCategory.map(([category, amt]) => (
              <li key={category} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <Badge tone={categoryTone(category)}>{category}</Badge>
                  <span className="font-medium tabular-nums">{naira(amt)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-amber-500" style={{ width: `${(amt / expMax) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}

const TREND_DAYS = 14;

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

async function RevenueTrend() {
  await connection();
  const start = startOfToday();
  start.setDate(start.getDate() - (TREND_DAYS - 1));

  const payments = await prisma.payment.findMany({
    where: { paidAt: { gte: start } },
    select: { amount: true, paidAt: true },
  });

  const byDay = new Map<string, number>();
  for (const p of payments) byDay.set(dayKey(p.paidAt), (byDay.get(dayKey(p.paidAt)) ?? 0) + p.amount);

  const bars = Array.from({ length: TREND_DAYS }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return { date: d, total: byDay.get(dayKey(d)) ?? 0 };
  });

  const max = Math.max(1, ...bars.map((b) => b.total));
  const periodTotal = bars.reduce((s, b) => s + b.total, 0);
  const fmt = (d: Date) => d.toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" });

  return (
    <Card className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">Revenue — last {TREND_DAYS} days</h2>
        <span className="text-sm font-semibold tabular-nums">{naira(periodTotal)}</span>
      </div>

      {periodTotal === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No payments in this period.</p>
      ) : (
        <div>
          <div className="flex h-40 items-end gap-0.5">
            {bars.map((b, i) => (
              <div
                key={i}
                title={`${fmt(b.date)}: ${naira(b.total)}`}
                className="flex h-full flex-1 flex-col justify-end"
              >
                <div
                  className={`w-full rounded-t bg-brand-600 ${b.total > 0 ? "min-h-[3px]" : ""}`}
                  style={{ height: `${(b.total / max) * 100}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-0.5">
            {bars.map((b, i) => (
              <span key={i} className="flex-1 text-center text-[10px] tabular-nums text-muted-foreground">
                {b.date.getDate()}
              </span>
            ))}
          </div>
        </div>
      )}
    </Card>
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
