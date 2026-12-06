"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { checkInReservation, type ActionState } from "./actions";
import { SubmitButton } from "@/components/ui/submit-button";

export function RowActions({ reservationId, status }: { reservationId: string; status: string }) {
  const [checkInState, checkIn] = useActionState<ActionState, FormData>(checkInReservation, null);

  useEffect(() => {
    if (!checkInState) return;
    if (checkInState.ok) toast.success(checkInState.message);
    else toast.error(checkInState.message);
  }, [checkInState]);

  if (status === "booked") {
    return (
      <form action={checkIn}>
        <input type="hidden" name="reservationId" value={reservationId} />
        <SubmitButton size="sm">Check in</SubmitButton>
      </form>
    );
  }

  return null;
}
