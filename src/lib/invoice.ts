// Shared invoice helpers.
export type InvoiceStatus = "open" | "settled" | "void";

export const INVOICE_STATUS: Record<
  InvoiceStatus,
  { label: string; tone: "amber" | "green" | "neutral" }
> = {
  open: { label: "Open", tone: "amber" },
  settled: { label: "Settled", tone: "green" },
  void: { label: "Void", tone: "neutral" },
};

export function invoiceStatusMeta(status: string) {
  return INVOICE_STATUS[status as InvoiceStatus] ?? { label: status, tone: "neutral" as const };
}

export function invoiceTotals(
  items: { amount: number; tax: number }[],
  payments: { amount: number }[],
) {
  const charges = items.reduce((s, i) => s + i.amount + i.tax, 0);
  const paid = payments.reduce((s, p) => s + p.amount, 0);
  return { charges, paid, balance: charges - paid };
}
