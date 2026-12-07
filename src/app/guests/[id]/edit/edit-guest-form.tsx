"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card } from "@/components/ui/card";
import { ID_TYPES, ID_TYPE_LABEL } from "@/lib/reservation";
import { updateGuest, type EditGuestState } from "../actions";

type GuestLite = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  idType: string | null;
  idDocument: string | null;
};

export function EditGuestForm({ guest }: { guest: GuestLite }) {
  const action = updateGuest.bind(null, guest.id);
  const [state, formAction] = useActionState<EditGuestState, FormData>(action, null);

  useEffect(() => {
    if (state && !state.ok) toast.error(state.message);
  }, [state]);

  return (
    <Card>
      <form action={formAction} className="space-y-4">
        <Field label="Full name" htmlFor="name">
          <Input id="name" name="name" defaultValue={guest.name} autoComplete="off" required />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone" htmlFor="phone">
            <Input
              id="phone"
              name="phone"
              type="tel"
              defaultValue={guest.phone ?? ""}
              placeholder="080..."
              autoComplete="off"
            />
          </Field>
          <Field label="Email" htmlFor="email">
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={guest.email ?? ""}
              placeholder="Optional"
              autoComplete="off"
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="ID type" htmlFor="idType">
            <Select id="idType" name="idType" defaultValue={guest.idType ?? ""}>
              <option value="">Not on file</option>
              {ID_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ID_TYPE_LABEL[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="ID number" htmlFor="idDocument">
            <Input
              id="idDocument"
              name="idDocument"
              defaultValue={guest.idDocument ?? ""}
              placeholder="Optional"
              autoComplete="off"
            />
          </Field>
        </div>

        <SubmitButton className="w-full">Save changes</SubmitButton>
      </form>
    </Card>
  );
}
