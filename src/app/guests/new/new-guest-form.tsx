"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card } from "@/components/ui/card";
import { ID_TYPES, ID_TYPE_LABEL } from "@/lib/reservation";
import { createGuest, type NewGuestState } from "./actions";

export function NewGuestForm() {
  const [state, action] = useActionState<NewGuestState, FormData>(createGuest, null);

  useEffect(() => {
    if (state && !state.ok) toast.error(state.message);
  }, [state]);

  return (
    <Card>
      <form action={action} className="space-y-4">
        <Field label="Full name" htmlFor="name">
          <Input id="name" name="name" autoComplete="off" placeholder="e.g. Amaka Obi" required />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone" htmlFor="phone">
            <Input id="phone" name="phone" type="tel" autoComplete="off" placeholder="080..." />
          </Field>
          <Field label="Email" htmlFor="email">
            <Input id="email" name="email" type="email" autoComplete="off" placeholder="Optional" />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="ID type" htmlFor="idType">
            <Select id="idType" name="idType" defaultValue="">
              <option value="">Not on file</option>
              {ID_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ID_TYPE_LABEL[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="ID number" htmlFor="idDocument">
            <Input id="idDocument" name="idDocument" autoComplete="off" placeholder="Optional" />
          </Field>
        </div>

        <SubmitButton className="w-full">Add guest</SubmitButton>
      </form>
    </Card>
  );
}
