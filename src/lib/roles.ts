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
