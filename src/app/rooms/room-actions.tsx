"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { updateRoomStatus, type RoomActionState } from "./actions";
import { SubmitButton } from "@/components/ui/submit-button";

type Variant = "primary" | "secondary";
type Transition = { to: string; label: string; variant: Variant };

// What a housekeeper can do next from each status. Occupied rooms have no
// manual transitions — they change via check-in / check-out.
const TRANSITIONS: Record<string, Transition[]> = {
  ready: [{ to: "out_of_service", label: "Out of service", variant: "secondary" }],
  dirty: [
    { to: "cleaning", label: "Start cleaning", variant: "primary" },
    { to: "ready", label: "Mark ready", variant: "secondary" },
  ],
  cleaning: [
    { to: "ready", label: "Mark ready", variant: "primary" },
    { to: "inspection", label: "Inspect", variant: "secondary" },
  ],
  inspection: [{ to: "ready", label: "Mark ready", variant: "primary" }],
  out_of_service: [{ to: "ready", label: "Return to service", variant: "primary" }],
};

export function RoomActions({ roomId, status }: { roomId: string; status: string }) {
  const [state, action] = useActionState<RoomActionState, FormData>(updateRoomStatus, null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  const options = TRANSITIONS[status] ?? [];
  if (options.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <form key={o.to} action={action} className="flex-1">
          <input type="hidden" name="roomId" value={roomId} />
          <input type="hidden" name="status" value={o.to} />
          <SubmitButton size="sm" variant={o.variant} className="w-full whitespace-nowrap px-2 text-xs">
            {o.label}
          </SubmitButton>
        </form>
      ))}
    </div>
  );
}
