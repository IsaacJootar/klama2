// Shared menu helpers.
export type MenuCategory = "food" | "drinks" | "bar";

export const MENU_CATEGORIES: { key: MenuCategory; label: string }[] = [
  { key: "food", label: "Food" },
  { key: "drinks", label: "Drinks" },
  { key: "bar", label: "Bar" },
];

export function categoryLabel(c: string): string {
  return MENU_CATEGORIES.find((x) => x.key === c)?.label ?? c;
}
