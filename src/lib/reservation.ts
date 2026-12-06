// Shared display helpers for reservation status.
export type ReservationStatus = "booked" | "checked_in" | "checked_out" | "cancelled";

export const STATUS_META: Record<
  ReservationStatus,
  { label: string; tone: "neutral" | "green" | "amber" | "red" | "brand" }
> = {
  booked: { label: "Booked", tone: "amber" },
  checked_in: { label: "In house", tone: "green" },
  checked_out: { label: "Checked out", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "red" },
};

export function nightsBetween(checkIn: Date, checkOut: Date): number {
  const ms = checkOut.getTime() - checkIn.getTime();
  return Math.max(1, Math.round(ms / 86_400_000));
}

export function fmtDate(d: Date): string {
  return d.toLocaleDateString("en-NG", { day: "numeric", month: "short" });
}
