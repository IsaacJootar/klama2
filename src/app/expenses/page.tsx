import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { cn, naira } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/stat-card";
import { categoryTone } from "@/lib/expense";
import { getCurrentUser } from "@/lib/current-user";
import { canUse } from "@/lib/permissions";
import { ExpenseToast } from "./expense-toast";
import { DeleteExpenseButton } from "./delete-expense-button";

type Period = "month" | "last" | "all";

const TABS: { key: Period; label: string }[] = [
  { key: "month", label: "This month" },
  { key: "last", label: "Last month" },
  { key: "all", label: "All" },
];

function fmtDate(d: Date) {
  return d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

// First-of-month boundary, `offset` months from the current month.
function monthStart(offset: number) {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + offset, 1);
}

export default function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ added?: string; period?: string }>;
}) {
  return (
    <div className="space-y-5">
      <header className="space-y-3">
        <Link href="/billing" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          ← Billing
        </Link>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight">Expenses</h1>
          <Link href="/expenses/new">
            <Button size="md">Add expense</Button>
          </Link>
        </div>
      </header>
      <Suspense fallback={<ExpensesSkeleton />}>
        <ExpenseList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ExpenseList({
  searchParams,
}: {
  searchParams: Promise<{ added?: string; period?: string }>;
}) {
  await connection();
  const { added, period: rawPeriod } = await searchParams;
  const period: Period = (["last", "all"] as const).includes(rawPeriod as never)
    ? (rawPeriod as Period)
    : "month";

  // Date window for the chosen period.
  let where: Prisma.ExpenseWhereInput = {};
  let periodLabel = "all time";
  if (period === "month") {
    where = { spentAt: { gte: monthStart(0) } };
    periodLabel = "this month";
  } else if (period === "last") {
    where = { spentAt: { gte: monthStart(-1), lt: monthStart(0) } };
    periodLabel = "last month";
  }

  const [me, expenses] = await Promise.all([
    getCurrentUser(),
    prisma.expense.findMany({ where, orderBy: { spentAt: "desc" } }),
  ]);
  const canDelete = !!me && canUse(me.role, "admin");

  const total = expenses.reduce((s, e) => s + e.amount, 0);

  // Totals per category, largest first.
  const byCategory = new Map<string, number>();
  for (const e of expenses) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
  const breakdown = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-5">
      <ExpenseToast added={added} />

      {/* Period filter */}
      <div className="flex gap-1 rounded-lg border border-border bg-surface p-1">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === "month" ? "/expenses" : `/expenses?period=${t.key}`}
            className={cn(
              "flex-1 rounded-md px-3 py-1.5 text-center text-sm font-medium transition-colors",
              period === t.key ? "bg-brand-600 text-white" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <StatCard
        tone="brand"
        label="Total spend"
        value={naira(total)}
        sub={`${expenses.length} expense(s) · ${periodLabel}`}
      />

      {breakdown.length > 1 && (
        <Card className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground">By category</h2>
          <ul className="space-y-1.5">
            {breakdown.map(([cat, amt]) => (
              <li key={cat} className="flex items-center justify-between gap-3">
                <Badge tone={categoryTone(cat)}>{cat}</Badge>
                <span className="text-sm font-medium tabular-nums">{naira(amt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {expenses.length === 0 ? (
        <Card className="py-14 text-center text-sm text-muted-foreground">
          No expenses for {periodLabel}.
        </Card>
      ) : (
        <div className="space-y-2.5">
          {expenses.map((e) => (
            <Card key={e.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Badge tone={categoryTone(e.category)}>{e.category}</Badge>
                  <span className="text-xs text-muted-foreground">{fmtDate(e.spentAt)}</span>
                </div>
                <p className="mt-1 truncate text-sm">
                  {e.description || "—"}
                  {e.vendor ? <span className="text-muted-foreground"> · {e.vendor}</span> : null}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <span className="font-semibold tabular-nums">{naira(e.amount)}</span>
                {canDelete && <DeleteExpenseButton id={e.id} />}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ExpensesSkeleton() {
  return (
    <div className="space-y-5">
      <div className="h-10 animate-pulse rounded-lg bg-muted" />
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
      <div className="space-y-2.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
