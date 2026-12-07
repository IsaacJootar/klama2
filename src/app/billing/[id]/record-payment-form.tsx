"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { recordPayment, type BillingState } from "../actions";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";

export function RecordPaymentForm({ invoiceId, balance }: { invoiceId: string; balance: number }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState<BillingState, FormData>(recordPayment, null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      formRef.current?.reset();
    } else toast.error(state.message);
  }, [state]);

  return (
    <Card>
      <h2 className="mb-3 font-semibold">Record a payment</h2>
      <form ref={formRef} action={action} className="space-y-4">
        <input type="hidden" name="invoiceId" value={invoiceId} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (₦)" htmlFor="amount">
            <Input
              id="amount"
              name="amount"
              type="number"
              min="1"
              step="1"
              required
              defaultValue={balance > 0 ? balance : ""}
              placeholder="0"
            />
          </Field>
          <Field label="Method" htmlFor="method">
            <Select id="method" name="method" defaultValue="cash">
              <option value="cash">Cash</option>
              <option value="transfer">Bank transfer</option>
              <option value="pos">POS</option>
            </Select>
          </Field>
        </div>
        <Field label="Reference" htmlFor="reference" hint="Optional — e.g. teller or POS ref">
          <Input id="reference" name="reference" autoComplete="off" placeholder="Optional" />
        </Field>
        <SubmitButton className="w-full">Record payment</SubmitButton>
      </form>
    </Card>
  );
}
