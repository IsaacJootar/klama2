"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card } from "@/components/ui/card";
import { ROLES, roleLabel } from "@/lib/roles";
import { createStaff, type NewStaffState } from "./actions";

export function NewStaffForm() {
  const [state, action] = useActionState<NewStaffState, FormData>(createStaff, null);

  useEffect(() => {
    if (state && !state.ok) toast.error(state.message);
  }, [state]);

  return (
    <Card>
      <form action={action} className="space-y-4">
        <Field label="Full name" htmlFor="name">
          <Input id="name" name="name" autoComplete="off" placeholder="e.g. Adaeze Okafor" required />
        </Field>

        <Field label="Email" htmlFor="email" hint="They'll use this to sign in.">
          <Input id="email" name="email" type="email" autoComplete="off" placeholder="name@hotel.local" required />
        </Field>

        <Field label="Role" htmlFor="role">
          <Select id="role" name="role" defaultValue="receptionist">
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Temporary password"
          htmlFor="password"
          hint="At least 6 characters. Share it with the staff member so they can sign in."
        >
          <Input id="password" name="password" type="text" autoComplete="off" minLength={6} required />
        </Field>

        <SubmitButton className="w-full">Create account</SubmitButton>
      </form>
    </Card>
  );
}
