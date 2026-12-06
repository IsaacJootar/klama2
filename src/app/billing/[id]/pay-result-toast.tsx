"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

export function PayResultToast({ status }: { status?: string }) {
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current || !status) return;
    shown.current = true;
    if (status === "success") toast.success("Payment received.");
    else if (status === "failed") toast.error("Payment was not completed.");
  }, [status]);
  return null;
}
