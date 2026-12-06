"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createOrder, type OrderState } from "../actions";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { naira } from "@/lib/utils";

type MenuItem = { id: string; name: string; price: number };
type Group = { label: string; items: MenuItem[] };
type Destination = { invoiceId: string; label: string };

export function OrderForm({ groups, destinations }: { groups: Group[]; destinations: Destination[] }) {
  const router = useRouter();
  const [state, action] = useActionState<OrderState, FormData>(createOrder, null);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [invoiceId, setInvoiceId] = useState(destinations[0]?.invoiceId ?? "");

  const priceById = useMemo(() => {
    const m = new Map<string, number>();
    groups.forEach((g) => g.items.forEach((i) => m.set(i.id, i.price)));
    return m;
  }, [groups]);

  const total = useMemo(
    () => Object.entries(qty).reduce((s, [id, q]) => s + (priceById.get(id) ?? 0) * q, 0),
    [qty, priceById],
  );
  const lines = Object.entries(qty).filter(([, q]) => q > 0);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      router.push("/restaurant");
    } else toast.error(state.message);
  }, [state, router]);

  function bump(id: string, delta: number) {
    setQty((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      return { ...prev, [id]: next };
    });
  }

  if (destinations.length === 0) {
    return (
      <Card className="py-14 text-center text-sm text-muted-foreground">
        No in-house guest has an open folio. Check a guest in first, then charge their order here.
      </Card>
    );
  }

  return (
    <form action={action} className="space-y-5 pb-28">
      {/* destination + hidden lines */}
      <Card>
        <label htmlFor="invoiceId" className="mb-1.5 block text-sm font-medium">
          Charge to
        </label>
        <Select id="invoiceId" name="invoiceId" value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)}>
          {destinations.map((d) => (
            <option key={d.invoiceId} value={d.invoiceId}>
              {d.label}
            </option>
          ))}
        </Select>
      </Card>

      {lines.map(([id, q]) => (
        <input key={id} type="hidden" name="line" value={`${id}:${q}`} />
      ))}

      {groups.map((g) =>
        g.items.length === 0 ? null : (
          <section key={g.label} className="space-y-2">
            <h2 className="text-sm font-semibold">{g.label}</h2>
            <ul className="space-y-2">
              {g.items.map((it) => {
                const q = qty[it.id] ?? 0;
                return (
                  <li key={it.id}>
                    <Card className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{it.name}</p>
                        <p className="text-sm text-muted-foreground tabular-nums">{naira(it.price)}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => bump(it.id, -1)}
                          disabled={q === 0}
                          aria-label={`Remove one ${it.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-lg font-semibold disabled:opacity-40"
                        >
                          −
                        </button>
                        <span className="w-5 text-center font-semibold tabular-nums">{q}</span>
                        <button
                          type="button"
                          onClick={() => bump(it.id, 1)}
                          aria-label={`Add one ${it.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-lg font-semibold text-white hover:bg-brand-700"
                        >
                          +
                        </button>
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          </section>
        ),
      )}

      {/* sticky total + submit */}
      <div className="fixed inset-x-0 bottom-16 z-20 border-t border-border bg-surface/95 p-3 backdrop-blur md:bottom-0 md:left-60">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <div className="flex-1">
            <p className="text-xs text-muted-foreground">
              {lines.reduce((s, [, q]) => s + q, 0)} item(s)
            </p>
            <p className="text-lg font-bold tabular-nums">{naira(total)}</p>
          </div>
          <SubmitButton size="lg" disabled={lines.length === 0}>
            Charge order
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}
