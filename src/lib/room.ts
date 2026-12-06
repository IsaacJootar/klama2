// Shared display helpers for room (housekeeping) status.
export type RoomStatus =
  | "ready"
  | "occupied"
  | "dirty"
  | "cleaning"
  | "inspection"
  | "out_of_service";

type Tone = "neutral" | "green" | "amber" | "red" | "brand" | "blue" | "purple";

export const ROOM_STATUS: Record<RoomStatus, { label: string; tone: Tone }> = {
  ready: { label: "Ready", tone: "green" },
  occupied: { label: "Occupied", tone: "brand" },
  dirty: { label: "Dirty", tone: "amber" },
  cleaning: { label: "Cleaning", tone: "blue" },
  inspection: { label: "Inspection", tone: "purple" },
  out_of_service: { label: "Out of service", tone: "red" },
};

export const ROOM_STATUS_ORDER: RoomStatus[] = [
  "ready",
  "occupied",
  "dirty",
  "cleaning",
  "inspection",
  "out_of_service",
];

export function roomStatusMeta(status: string) {
  return ROOM_STATUS[status as RoomStatus] ?? { label: status, tone: "neutral" as Tone };
}
