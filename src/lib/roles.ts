// Staff roles and their display labels.
export const ROLES = ["receptionist", "housekeeping", "kitchen", "manager"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<string, string> = {
  receptionist: "Receptionist",
  housekeeping: "Housekeeping",
  kitchen: "Kitchen",
  manager: "Manager",
};

export function roleLabel(role: string): string {
  return ROLE_LABEL[role] ?? role;
}

// Badge tones per role (matches the Badge component's Tone union).
export const ROLE_TONE: Record<string, "brand" | "blue" | "amber" | "purple" | "neutral"> = {
  manager: "purple",
  receptionist: "brand",
  housekeeping: "blue",
  kitchen: "amber",
};

export function roleTone(role: string): "brand" | "blue" | "amber" | "purple" | "neutral" {
  return ROLE_TONE[role] ?? "neutral";
}
