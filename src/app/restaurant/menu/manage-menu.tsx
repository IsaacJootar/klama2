"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { addMenuItem, toggleMenuItem, type MenuState } from "./actions";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { naira } from "@/lib/utils";
import { MENU_CATEGORIES } from "@/lib/menu";

type Item = { id: string; name: string; category: string; price: number; isAvailable: boolean };

export function ManageMenu({ groups }: { groups: { label: string; items: Item[] }[] }) {
  const addRef = useRef<HTMLFormElement>(null);
  const [addState, addAction] = useActionState<MenuState, FormData>(addMenuItem, null);
  const [toggleState, toggleAction] = useActionState<MenuState, FormData>(toggleMenuItem, null);

  useEffect(() => {
    if (!addState) return;
    if (addState.ok) {
      toast.success(addState.message);
      addRef.current?.reset();
    } else toast.error(addState.message);
  }, [addState]);

  useEffect(() => {
    if (!toggleState) return;
    if (toggleState.ok) toast.success(toggleState.message);
    else toast.error(toggleState.message);
  }, [toggleState]);

  return (
    <div className="space-y-5">
      <Card>
        <h2 className="mb-3 font-semibold">Add a menu item</h2>
        <form ref={addRef} action={addAction} className="space-y-4">
          <Field label="Name" htmlFor="name">
            <Input id="name" name="name" required placeholder="e.g. Grilled Fish" autoComplete="off" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category" htmlFor="category">
              <Select id="category" name="category" defaultValue="food">
                {MENU_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Price (₦)" htmlFor="price">
              <Input id="price" name="price" type="number" min="1" step="1" required placeholder="0" />
            </Field>
          </div>
          <SubmitButton className="w-full">Add item</SubmitButton>
        </form>
      </Card>

      {groups.map((g) => (
        <section key={g.label} className="space-y-3">
          <h2 className="text-sm font-semibold">{g.label}</h2>
          {g.items.length === 0 ? (
            <Card className="py-6 text-center text-sm text-muted-foreground">Nothing here yet.</Card>
          ) : (
            <ul className="space-y-2">
              {g.items.map((it) => (
                <li key={it.id}>
                  <Card className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{it.name}</p>
                      <p className="text-sm text-muted-foreground tabular-nums">{naira(it.price)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      {it.isAvailable ? (
                        <Badge tone="green">Available</Badge>
                      ) : (
                        <Badge tone="neutral">Hidden</Badge>
                      )}
                      <form action={toggleAction}>
                        <input type="hidden" name="id" value={it.id} />
                        <input type="hidden" name="available" value={it.isAvailable ? "false" : "true"} />
                        <SubmitButton size="sm" variant="secondary">
                          {it.isAvailable ? "Hide" : "Show"}
                        </SubmitButton>
                      </form>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
