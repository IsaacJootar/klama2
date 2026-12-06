"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { checkInReservation, checkOutReservation, type ActionState } from "./actions";
import { SubmitButton } from "@/components/ui/submit-button";

export function RowActions({ reservationId, status }: { reservationId: string; status: string }) {
  const [checkInState, checkIn] = useActionState<ActionState, FormData>(checkInReservation, null);
  const [checkOutState, checkOut] = useActionState<ActionState, FormData>(checkOutReservation, null);

  useEffect(() => {
    if (!checkInState) return;
    if (checkInState.ok) toast.success(checkInState.message);
    else toast.error(checkInState.message);
  }, [checkInState]);

  useEffect(() => {
    if (!checkOutState) return;
    if (checkOutState.ok) toast.success(checkOutState.message);
    else toast.error(checkOutState.message);
  }, [checkOutState]);

  if (status === "booked") {
    return (
      <form action={checkIn}>
        <input type="hidden" name="reservationId" value={reservationId} />
        <SubmitButton size="sm">Check in</SubmitButton>
      </form>
    );
  }

  if (status === "checked_in") {
    return (
      <form action={checkOut}>
        <input type="hidden" name="reservationId" value={reservationId} />
        <SubmitButton size="sm" variant="secondary">
          Check out
        </SubmitButton>
      </form>
    );
  }

  return null;
}
