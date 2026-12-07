import { prisma } from "./db";
import { getCurrentUser } from "./current-user";

type Tone = "neutral" | "green" | "amber" | "red" | "brand" | "blue" | "purple";

// Display label + badge tone for each action key.
export const ACTIVITY_META: Record<string, { label: string; tone: Tone }> = {
  "booking.create": { label: "New booking", tone: "green" },
  "reservation.check_in": { label: "Check-in", tone: "brand" },
  "reservation.check_out": { label: "Check-out", tone: "neutral" },
  "payment.record": { label: "Payment", tone: "green" },
  "charge.add": { label: "Charge", tone: "amber" },
  "staff.create": { label: "Staff added", tone: "blue" },
  "staff.update": { label: "Staff updated", tone: "blue" },
  "staff.activate": { label: "Staff reactivated", tone: "green" },
  "staff.deactivate": { label: "Staff deactivated", tone: "red" },
  "staff.reset_password": { label: "Password reset", tone: "amber" },
  "expense.create": { label: "Expense", tone: "amber" },
  "expense.delete": { label: "Expense removed", tone: "red" },
  "guest.create": { label: "Guest added", tone: "purple" },
  "guest.update": { label: "Guest updated", tone: "purple" },
  "housekeeping.status": { label: "Housekeeping", tone: "blue" },
};

export function activityMeta(action: string): { label: string; tone: Tone } {
  return ACTIVITY_META[action] ?? { label: action, tone: "neutral" };
}

// Record a notable action, attributed to the current user when there is one.
// Logging must never break the primary operation, so failures are swallowed.
export async function logActivity(input: {
  action: string;
  summary: string;
  entity?: string;
  entityId?: string;
}): Promise<void> {
  try {
    const me = await getCurrentUser();
    await prisma.activityLog.create({
      data: {
        userId: me?.id ?? null,
        action: input.action,
        summary: input.summary,
        entity: input.entity ?? null,
        entityId: input.entityId ?? null,
      },
    });
  } catch {
    // Never let an audit-log write take down the action it describes.
  }
}
