import { prisma } from "./db";

export const PAYMENT_PROVIDERS = ["paystack", "flutterwave"] as const;
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];

export const PROVIDER_LABEL: Record<PaymentProvider, string> = {
  paystack: "Paystack",
  flutterwave: "Flutterwave",
};

function toggleKey(p: PaymentProvider) {
  return `pay.${p}.enabled`;
}

/** Providers the operator has toggled ON in settings (ignores key presence). */
export async function getEnabledProviders(): Promise<Set<PaymentProvider>> {
  const rows = await prisma.setting.findMany({
    where: { key: { in: PAYMENT_PROVIDERS.map(toggleKey) } },
  });
  const on = new Set<PaymentProvider>();
  for (const p of PAYMENT_PROVIDERS) {
    if (rows.find((r) => r.key === toggleKey(p))?.value === "true") on.add(p);
  }
  return on;
}

/** Whether the provider's secret key is present in the environment. */
export function providerKeyConfigured(p: PaymentProvider): boolean {
  if (p === "paystack") return Boolean(process.env.PAYSTACK_SECRET_KEY);
  if (p === "flutterwave") return Boolean(process.env.FLUTTERWAVE_SECRET_KEY);
  return false;
}

/** Providers usable at the point of sale: toggled on AND with keys configured. */
export async function getUsableProviders(): Promise<PaymentProvider[]> {
  const enabled = await getEnabledProviders();
  return PAYMENT_PROVIDERS.filter((p) => enabled.has(p) && providerKeyConfigured(p));
}
