// Expense categories and their display helpers.
export const EXPENSE_CATEGORIES = [
  "Supplies",
  "Utilities",
  "Maintenance",
  "Salaries",
  "Food & Beverage",
  "Laundry",
  "Transport",
  "Other",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

// Badge tone per category (matches the Badge component's Tone union).
type Tone = "neutral" | "green" | "amber" | "red" | "brand" | "blue" | "purple";

const CATEGORY_TONE: Record<string, Tone> = {
  Supplies: "blue",
  Utilities: "amber",
  Maintenance: "purple",
  Salaries: "brand",
  "Food & Beverage": "green",
  Laundry: "blue",
  Transport: "amber",
  Other: "neutral",
};

export function categoryTone(category: string): Tone {
  return CATEGORY_TONE[category] ?? "neutral";
}
