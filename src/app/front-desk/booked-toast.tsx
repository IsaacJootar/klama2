"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

// Shows a success toast after a booking redirect (?booked=REF&rooms=...&checkedIn=1).
export function BookedToast({
  reference,
  rooms,
  checkedIn,
}: {
  reference?: string;
  rooms?: string;
  checkedIn?: string;
}) {
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current || !reference) return;
    shown.current = true;
    const roomsPart = rooms ? ` · ${rooms}` : "";
    toast.success(
      checkedIn
        ? `Booking ${reference} created & checked in${roomsPart}.`
        : `Booking ${reference} created${roomsPart}.`,
    );
  }, [reference, rooms, checkedIn]);
  return null;
}
