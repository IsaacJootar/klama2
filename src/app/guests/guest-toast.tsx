"use client";

import { useEffect } from "react";
import { toast } from "sonner";

export function GuestToast({ updated }: { updated?: string }) {
  useEffect(() => {
    if (updated) toast.success("Guest details updated.");
  }, [updated]);
  return null;
}
