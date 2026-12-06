"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { markOrderServed, type OrderState } from "./actions";
import { SubmitButton } from "@/components/ui/submit-button";

export function OrderActions({ orderId, status }: { orderId: string; status: string }) {
  const [state, action] = useActionState<OrderState, FormData>(markOrderServed, null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  if (status !== "open" && status !== "sent") return null;

  return (
    <form action={action}>
      <input type="hidden" name="orderId" value={orderId} />
      <SubmitButton size="sm" variant="secondary">
        Mark served
      </SubmitButton>
    </form>
  );
}
