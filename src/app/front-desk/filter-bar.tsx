"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input, Select } from "@/components/ui/field";
import { Button } from "@/components/ui/button";

// Search + payment filter for the reservation list. Preserves the current
// status tab and pushes the query into the URL so the server re-filters.
export function FilterBar({
  filter,
  q,
  pay,
}: {
  filter: string;
  q: string;
  pay: string;
}) {
  const router = useRouter();
  const [text, setText] = useState(q);

  function push(next: { q?: string; pay?: string }) {
    const params = new URLSearchParams();
    if (filter && filter !== "active") params.set("filter", filter);
    const nextQ = next.q ?? text;
    const nextPay = next.pay ?? pay;
    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextPay && nextPay !== "any") params.set("pay", nextPay);
    const qs = params.toString();
    router.push(qs ? `/front-desk?${qs}` : "/front-desk");
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <form
        className="flex flex-1 gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          push({});
        }}
      >
        <div className="relative flex-1">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search name, ref or phone"
            aria-label="Search reservations"
            autoComplete="off"
          />
          {text && (
            <button
              type="button"
              onClick={() => {
                setText("");
                push({ q: "" });
              }}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-1.5 text-muted-foreground hover:text-foreground"
            >
              ×
            </button>
          )}
        </div>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      <Select
        value={pay || "any"}
        onChange={(e) => push({ pay: e.target.value })}
        aria-label="Filter by payment"
        className="sm:w-40"
      >
        <option value="any">Any payment</option>
        <option value="paid">Paid</option>
        <option value="pending">Pending</option>
      </Select>
    </div>
  );
}
