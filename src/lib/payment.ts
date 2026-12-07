// Payment method display labels.
export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  cash: "Cash",
  card: "Card",
  transfer: "Transfer",
  paystack: "Paystack",
  flutterwave: "Flutterwave",
};

export function methodLabel(method: string): string {
  return PAYMENT_METHOD_LABEL[method] ?? method;
}
