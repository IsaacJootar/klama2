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

// Payment standing for a reservation/invoice, derived live from the balance
// (never a manual flag). Used for the list badge and the payment filter.
export type PaymentState = "paid" | "part" | "due" | "none";

export const PAYMENT_STATE: Record<
  PaymentState,
  { label: string; tone: "green" | "blue" | "amber" | "neutral" }
> = {
  paid: { label: "Paid", tone: "green" },
  part: { label: "Part-paid", tone: "blue" },
  due: { label: "Payment due", tone: "amber" },
  none: { label: "No charge", tone: "neutral" },
};

export function paymentState(charges: number, paid: number): PaymentState {
  if (charges <= 0) return "none";
  if (paid >= charges) return "paid";
  if (paid > 0) return "part";
  return "due";
}
