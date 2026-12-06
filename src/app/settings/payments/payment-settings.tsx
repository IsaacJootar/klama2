"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { setPaymentToggle, type SettingsState } from "./actions";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";

export type ProviderRow = {
  provider: "paystack" | "flutterwave";
  label: string;
  enabled: boolean;
  keyConfigured: boolean;
};

export function PaymentSettings({ providers }: { providers: ProviderRow[] }) {
  const [state, action] = useActionState<SettingsState, FormData>(setPaymentToggle, null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Toggle the online payment gateways your front desk can charge through. Whichever are on (and have
        API keys configured) appear on the guest invoice. Card details are entered on the gateway&apos;s own
        secure page — never in this app.
      </p>

      {providers.map((p) => (
        <Card key={p.provider} className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-semibold">{p.label}</p>
              {p.enabled ? <Badge tone="green">On</Badge> : <Badge tone="neutral">Off</Badge>}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {p.keyConfigured ? "API keys configured" : "API keys missing — add them to .env"}
            </p>
          </div>
          <form action={action}>
            <input type="hidden" name="provider" value={p.provider} />
            <input type="hidden" name="enabled" value={p.enabled ? "false" : "true"} />
            <SubmitButton size="sm" variant={p.enabled ? "secondary" : "primary"}>
              {p.enabled ? "Turn off" : "Turn on"}
            </SubmitButton>
          </form>
        </Card>
      ))}
    </div>
  );
}
