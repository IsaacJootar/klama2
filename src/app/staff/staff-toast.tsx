"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

// Shows a success toast after a staff account is created (?created=Name) or
// changed (?updated=Name).
export function StaffToast({ created, updated }: { created?: string; updated?: string }) {
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current) return;
    if (created) {
      shown.current = true;
      toast.success(`${created} added.`);
    } else if (updated) {
      shown.current = true;
      toast.success(`${updated} updated.`);
    }
  }, [created, updated]);
  return null;
}
