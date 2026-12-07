"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

// Shows a success toast after a staff account is created (?created=Name).
export function StaffToast({ created }: { created?: string }) {
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current || !created) return;
    shown.current = true;
    toast.success(`${created} added.`);
  }, [created]);
  return null;
}
