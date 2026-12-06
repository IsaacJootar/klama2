// Minimal class-name joiner (no extra dependencies).
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

// Format a number as Nigerian Naira, e.g. 27500 -> "₦27,500".
export function naira(amount: number): string {
  return "₦" + Math.round(amount).toLocaleString("en-NG");
}
