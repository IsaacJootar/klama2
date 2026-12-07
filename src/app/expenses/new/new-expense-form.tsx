"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card } from "@/components/ui/card";
import { EXPENSE_CATEGORIES } from "@/lib/expense";
import { createExpense, type NewExpenseState } from "./actions";

export function NewExpenseForm({ today }: { today: string }) {
  const [state, action] = useActionState<NewExpenseState, FormData>(createExpense, null);

  useEffect(() => {
    if (state && !state.ok) toast.error(state.message);
  }, [state]);

  return (
    <Card>
      <form action={action} className="space-y-4">
        <Field label="Amount (₦)" htmlFor="amount">
          <Input id="amount" name="amount" type="number" min="1" step="any" inputMode="decimal" placeholder="0" required />
        </Field>

        <Field label="Category" htmlFor="category">
          <Select id="category" name="category" defaultValue="Supplies">
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Description" htmlFor="description" hint="Optional.">
          <Input id="description" name="description" autoComplete="off" placeholder="e.g. Diesel for generator" />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Vendor" htmlFor="vendor" hint="Optional.">
            <Input id="vendor" name="vendor" autoComplete="off" placeholder="e.g. MarketMart" />
          </Field>
          <Field label="Date" htmlFor="spentAt">
            <Input id="spentAt" name="spentAt" type="date" defaultValue={today} max={today} />
          </Field>
        </div>

        <SubmitButton className="w-full">Record expense</SubmitButton>
      </form>
    </Card>
  );
}
