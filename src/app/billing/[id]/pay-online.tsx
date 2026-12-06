"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { startOnlinePayment, type PayInitState } from "../actions";
import { Card } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/submit-button";

const LABEL: Record<string, string> = {
  paystack: "Pay with Paystack",
  flutterwave: "Pay with Flutterwave",
};

export function PayOnline({ invoiceId, providers }: { invoiceId: string; providers: string[] }) {
  const [state, action] = useActionState<PayInitState, FormData>(startOnlinePayment, null);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      setRedirecting(true);
      toast.success("Redirecting to the payment page…");
      window.location.assign(state.url);
    } else {
      toast.error(state.message);
    }
  }, [state]);

  if (providers.length === 0) return null;

  return (
    <Card>
      <h2 className="mb-3 font-semibold">Pay online</h2>
      <div className="space-y-2">
        {providers.map((p) => (
          <form key={p} action={action}>
            <input type="hidden" name="provider" value={p} />
            <input type="hidden" name="invoiceId" value={invoiceId} />
            <SubmitButton className="w-full" variant="secondary" disabled={redirecting}>
              {LABEL[p] ?? p}
            </SubmitButton>
          </form>
        ))}
      </div>
    </Card>
  );
}
