"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { openShift, closeShift, type BillingState } from "./actions";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { naira } from "@/lib/utils";

export type ShiftInfo =
  | { open: false }
  | { open: true; openedAt: string; openingFloat: number; expectedCash: number; cashierName: string };

export function ShiftCard({ shift }: { shift: ShiftInfo }) {
  const openRef = useRef<HTMLFormElement>(null);
  const [openState, openAction] = useActionState<BillingState, FormData>(openShift, null);
  const [closeState, closeAction] = useActionState<BillingState, FormData>(closeShift, null);

  useEffect(() => {
    if (!openState) return;
    if (openState.ok) {
      toast.success(openState.message);
      openRef.current?.reset();
    } else toast.error(openState.message);
  }, [openState]);

  useEffect(() => {
    if (!closeState) return;
    if (closeState.ok) toast.success(closeState.message);
    else toast.error(closeState.message);
  }, [closeState]);

  if (!shift.open) {
    return (
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Cashier shift</h2>
          <span className="text-xs font-medium text-muted-foreground">No shift open</span>
        </div>
        <form ref={openRef} action={openAction} className="flex items-end gap-2">
          <div className="flex-1">
            <label htmlFor="openingFloat" className="mb-1.5 block text-sm font-medium">
              Opening float (₦)
            </label>
            <Input id="openingFloat" name="openingFloat" type="number" min="0" step="1" required placeholder="0" />
          </div>
          <SubmitButton>Open shift</SubmitButton>
        </form>
      </Card>
    );
  }

  const opened = new Date(shift.openedAt).toLocaleString("en-NG", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">Cashier shift</h2>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Open
        </span>
      </div>

      <dl className="mb-4 grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Opened</dt>
          <dd className="font-medium">{opened}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Float</dt>
          <dd className="font-medium tabular-nums">{naira(shift.openingFloat)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Expected</dt>
          <dd className="font-semibold tabular-nums">{naira(shift.expectedCash)}</dd>
        </div>
      </dl>

      <form action={closeAction} className="flex items-end gap-2">
        <div className="flex-1">
          <label htmlFor="countedCash" className="mb-1.5 block text-sm font-medium">
            Counted cash (₦)
          </label>
          <Input id="countedCash" name="countedCash" type="number" min="0" step="1" required placeholder="0" />
        </div>
        <SubmitButton variant="secondary">Close shift</SubmitButton>
      </form>
    </Card>
  );
}
