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

// ── Hotel profile (shown in the app header and on printed invoices) ──

export type HotelProfile = { name: string; address: string; phone: string; email: string };

export const DEFAULT_HOTEL_NAME = "Hotel";

const HOTEL_KEYS = {
  name: "hotel.name",
  address: "hotel.address",
  phone: "hotel.phone",
  email: "hotel.email",
} as const;

export async function getHotelProfile(): Promise<HotelProfile> {
  const rows = await prisma.setting.findMany({ where: { key: { in: Object.values(HOTEL_KEYS) } } });
  const val = (k: string) => rows.find((r) => r.key === k)?.value ?? "";
  return {
    name: val(HOTEL_KEYS.name) || DEFAULT_HOTEL_NAME,
    address: val(HOTEL_KEYS.address),
    phone: val(HOTEL_KEYS.phone),
    email: val(HOTEL_KEYS.email),
  };
}

export async function setHotelProfile(p: HotelProfile): Promise<void> {
  const entries: [string, string][] = [
    [HOTEL_KEYS.name, p.name],
    [HOTEL_KEYS.address, p.address],
    [HOTEL_KEYS.phone, p.phone],
    [HOTEL_KEYS.email, p.email],
  ];
  await prisma.$transaction(
    entries.map(([key, value]) =>
      prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } }),
    ),
  );
}
