"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

// Shows a success toast after an expense is recorded (?added=1).
export function ExpenseToast({ added }: { added?: string }) {
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current || !added) return;
    shown.current = true;
    toast.success("Expense recorded.");
  }, [added]);
  return null;
}
