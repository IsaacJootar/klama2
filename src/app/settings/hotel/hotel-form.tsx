"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Field, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card } from "@/components/ui/card";
import type { HotelProfile } from "@/lib/settings";
import { saveHotelProfile, type HotelSettingsState } from "./actions";

export function HotelForm({ profile }: { profile: HotelProfile }) {
  const [state, action] = useActionState<HotelSettingsState, FormData>(saveHotelProfile, null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  return (
    <Card>
      <form action={action} className="space-y-4">
        <Field label="Hotel name" htmlFor="name" hint="Shown in the app header and on invoices.">
          <Input id="name" name="name" defaultValue={profile.name} autoComplete="off" required />
        </Field>
        <Field label="Address" htmlFor="address">
          <Input id="address" name="address" defaultValue={profile.address} autoComplete="off" placeholder="Street, city" />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Phone" htmlFor="phone">
            <Input id="phone" name="phone" type="tel" defaultValue={profile.phone} autoComplete="off" placeholder="080..." />
          </Field>
          <Field label="Email" htmlFor="email">
            <Input id="email" name="email" type="email" defaultValue={profile.email} autoComplete="off" placeholder="hello@hotel.com" />
          </Field>
        </div>
        <SubmitButton className="w-full">Save details</SubmitButton>
      </form>
    </Card>
  );
}
