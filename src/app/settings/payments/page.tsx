import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import {
  PAYMENT_PROVIDERS,
  PROVIDER_LABEL,
  getEnabledProviders,
  providerKeyConfigured,
} from "@/lib/settings";
import { PaymentSettings, type ProviderRow } from "./payment-settings";

export default function PaymentSettingsPage() {
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Payment settings</h1>
        <Link href="/billing" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          Back
        </Link>
      </header>
      <Suspense fallback={<SettingsSkeleton />}>
        <SettingsLoader />
      </Suspense>
    </div>
  );
}

async function SettingsLoader() {
  await connection();
  const enabled = await getEnabledProviders();

  const providers: ProviderRow[] = PAYMENT_PROVIDERS.map((p) => ({
    provider: p,
    label: PROVIDER_LABEL[p],
    enabled: enabled.has(p),
    keyConfigured: providerKeyConfigured(p),
  }));

  return <PaymentSettings providers={providers} />;
}

function SettingsSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 2 }).map((_, i) => (
        <Card key={i} className="h-[76px] animate-pulse bg-muted" />
      ))}
    </div>
  );
}
