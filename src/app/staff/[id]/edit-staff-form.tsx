"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ROLES, roleLabel } from "@/lib/roles";
import { updateStaff, setActive, resetPassword, type StaffActionState } from "./actions";

export function EditStaffForm({
  id,
  name,
  email,
  role,
  active,
  isSelf,
}: {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  isSelf: boolean;
}) {
  const [editState, editAction] = useActionState<StaffActionState, FormData>(updateStaff, null);
  const [activeState, activeAction] = useActionState<StaffActionState, FormData>(setActive, null);
  const [pwState, pwAction] = useActionState<StaffActionState, FormData>(resetPassword, null);

  // Surface errors from every action, and the one success that stays on-page.
  useEffect(() => {
    if (editState && !editState.ok) toast.error(editState.message);
  }, [editState]);
  useEffect(() => {
    if (activeState && !activeState.ok) toast.error(activeState.message);
  }, [activeState]);
  useEffect(() => {
    if (pwState) toast[pwState.ok ? "success" : "error"](pwState.message);
  }, [pwState]);

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="truncate text-sm text-muted-foreground">{email}</p>
          <Badge tone={active ? "green" : "red"}>{active ? "Active" : "Inactive"}</Badge>
        </div>

        <form action={editAction} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <Field label="Full name" htmlFor="name">
            <Input id="name" name="name" defaultValue={name} required />
          </Field>
          <Field
            label="Role"
            htmlFor="role"
            hint={isSelf ? "You can't change your own role." : undefined}
          >
            <Select id="role" name="role" defaultValue={role} disabled={isSelf}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {roleLabel(r)}
                </option>
              ))}
            </Select>
          </Field>
          <SubmitButton className="w-full">Save changes</SubmitButton>
        </form>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold">Reset password</h2>
        <form action={pwAction} className="space-y-3">
          <input type="hidden" name="id" value={id} />
          <Field label="New temporary password" htmlFor="password" hint="At least 6 characters.">
            <Input id="password" name="password" type="text" autoComplete="off" minLength={6} required />
          </Field>
          <SubmitButton variant="secondary" className="w-full">
            Reset password
          </SubmitButton>
        </form>
      </Card>

      {!isSelf && (
        <Card className="space-y-3">
          <h2 className="text-sm font-semibold">{active ? "Deactivate account" : "Reactivate account"}</h2>
          <p className="text-sm text-muted-foreground">
            {active
              ? "They won't be able to sign in. Their payment and shift history is kept."
              : "They'll be able to sign in again."}
          </p>
          <form action={activeAction}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="active" value={active ? "false" : "true"} />
            <SubmitButton variant={active ? "danger" : "primary"} className="w-full">
              {active ? "Deactivate" : "Reactivate"}
            </SubmitButton>
          </form>
        </Card>
      )}
    </div>
  );
}
