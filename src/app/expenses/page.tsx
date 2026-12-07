import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { naira } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/stat-card";
import { categoryTone } from "@/lib/expense";
import { ExpenseToast } from "./expense-toast";

function fmtDate(d: Date) {
  return d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

export default function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ added?: string }>;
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

async function ExpenseList({ searchParams }: { searchParams: Promise<{ added?: string }> }) {
  await connection();
  const { added } = await searchParams;
  const expenses = await prisma.expense.findMany({ orderBy: { spentAt: "desc" } });
  const total = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-5">
      <ExpenseToast added={added} />
      <StatCard tone="brand" label="Total spend" value={naira(total)} sub={`${expenses.length} expense(s)`} />

      {expenses.length === 0 ? (
        <Card className="py-14 text-center text-sm text-muted-foreground">No expenses recorded yet.</Card>
      ) : (
        <div className="space-y-2.5">
          {expenses.map((e) => (
            <Card key={e.id} className="flex items-center justify-between gap-3">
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
              <span className="shrink-0 font-semibold tabular-nums">{naira(e.amount)}</span>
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
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
      <div className="space-y-2.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
