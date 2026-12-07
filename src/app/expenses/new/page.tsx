import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { NewExpenseForm } from "./new-expense-form";

export default function NewExpensePage() {
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <header className="space-y-1">
        <Link href="/expenses" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          ← Expenses
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Add expense</h1>
      </header>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-muted" />}>
        <FormLoader />
      </Suspense>
    </div>
  );
}

async function FormLoader() {
  await connection();
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return <NewExpenseForm today={today} />;
}
