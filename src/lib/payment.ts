// Payment method display labels.
export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  cash: "Cash",
  card: "Card",
  transfer: "Bank transfer",
  pos: "POS",
  paystack: "Paystack",
  flutterwave: "Flutterwave",
};

// The ways money is taken over the counter (cash, bank transfer, POS terminal).
export const COUNTER_METHODS = ["cash", "transfer", "pos"] as const;

export function methodLabel(method: string): string {
  return PAYMENT_METHOD_LABEL[method] ?? method;
}
