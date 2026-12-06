"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { addCharge, type BillingState } from "../actions";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";

export function AddChargeForm({ invoiceId }: { invoiceId: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState<BillingState, FormData>(addCharge, null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      formRef.current?.reset();
    } else toast.error(state.message);
  }, [state]);

  return (
    <Card>
      <h2 className="mb-3 font-semibold">Add a charge</h2>
      <form ref={formRef} action={action} className="space-y-4">
        <input type="hidden" name="invoiceId" value={invoiceId} />
        <Field label="Description" htmlFor="description">
          <Input id="description" name="description" required placeholder="e.g. Laundry" autoComplete="off" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (₦)" htmlFor="chargeAmount">
            <Input id="chargeAmount" name="amount" type="number" min="1" step="1" required placeholder="0" />
          </Field>
          <Field label="Type" htmlFor="source">
            <Select id="source" name="source" defaultValue="service">
              <option value="service">Service</option>
              <option value="other">Other</option>
            </Select>
          </Field>
        </div>
        <SubmitButton variant="secondary" className="w-full">
          Add charge
        </SubmitButton>
      </form>
    </Card>
  );
}
