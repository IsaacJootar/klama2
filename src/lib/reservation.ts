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

export type BookingMarket = "domestic" | "international";

// Which rate applies for a market. International falls back to the domestic
// (base) rate when no separate international rate is set on the room type.
export function rateFor(
  rt: { baseRate: number; intlRate: number | null },
  market: BookingMarket,
): number {
  return market === "international" && rt.intlRate != null ? rt.intlRate : rt.baseRate;
}

// "Booked via" channel options and labels.
export const CHANNELS = ["front_desk", "phone", "whatsapp", "walk_in", "online"] as const;
export const CHANNEL_LABEL: Record<string, string> = {
  front_desk: "Front desk",
  phone: "Phone",
  whatsapp: "WhatsApp",
  walk_in: "Walk-in",
  online: "Online",
};

// Guest ID document types.
export const ID_TYPES = ["national_id", "drivers_licence", "passport", "voter_card", "other"] as const;
export const ID_TYPE_LABEL: Record<string, string> = {
  national_id: "National ID",
  drivers_licence: "Driver's licence",
  passport: "International passport",
  voter_card: "Voter card",
  other: "Other",
};

export function nightsBetween(checkIn: Date, checkOut: Date): number {
  const ms = checkOut.getTime() - checkIn.getTime();
  return Math.max(1, Math.round(ms / 86_400_000));
}

export function fmtDate(d: Date): string {
  return d.toLocaleDateString("en-NG", { day: "numeric", month: "short" });
}

// Short, human-quotable booking reference. Unambiguous alphabet (no 0/O/1/I)
// so it reads cleanly over the phone.
const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeReference(len = 6): string {
  let out = "";
  for (let i = 0; i < len; i++) {
    out += REF_ALPHABET[Math.floor(Math.random() * REF_ALPHABET.length)];
  }
  return out;
}

// Display a reservation's reference, falling back to a code derived from its
// id for older rows that predate the reference field.
export function displayRef(reservation: { reference: string | null; id: string }): string {
  return reservation.reference ?? reservation.id.slice(-6).toUpperCase();
}
