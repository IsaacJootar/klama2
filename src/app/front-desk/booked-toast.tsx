"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

// Shows a success toast after a booking redirect (?booked=REF&rooms=...).
export function BookedToast({ reference, rooms }: { reference?: string; rooms?: string }) {
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current || !reference) return;
    shown.current = true;
    toast.success(`Booking ${reference} created${rooms ? ` · ${rooms}` : ""}.`);
  }, [reference, rooms]);
  return null;
}
