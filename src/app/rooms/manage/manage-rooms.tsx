"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { addRoom, addRoomType, type RoomActionState } from "../actions";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { naira } from "@/lib/utils";

type RoomType = { id: string; name: string; rate: number; capacity: number; rooms: number };

export function ManageRooms({ types }: { types: RoomType[] }) {
  const roomForm = useRef<HTMLFormElement>(null);
  const typeForm = useRef<HTMLFormElement>(null);

  const [roomState, addRoomAction] = useActionState<RoomActionState, FormData>(addRoom, null);
  const [typeState, addTypeAction] = useActionState<RoomActionState, FormData>(addRoomType, null);

  useEffect(() => {
    if (!roomState) return;
    if (roomState.ok) {
      toast.success(roomState.message);
      roomForm.current?.reset();
    } else toast.error(roomState.message);
  }, [roomState]);

  useEffect(() => {
    if (!typeState) return;
    if (typeState.ok) {
      toast.success(typeState.message);
      typeForm.current?.reset();
    } else toast.error(typeState.message);
  }, [typeState]);

  return (
    <div className="space-y-5">
      {/* Add a room */}
      <Card>
        <h2 className="mb-3 font-semibold">Add a room</h2>
        {types.length === 0 ? (
          <p className="text-sm text-muted-foreground">Add a room type first, then you can add rooms.</p>
        ) : (
          <form ref={roomForm} action={addRoomAction} className="space-y-4">
            <Field label="Room number" htmlFor="number">
              <Input id="number" name="number" required placeholder="e.g. 305" autoComplete="off" />
            </Field>
            <Field label="Room type" htmlFor="roomTypeId">
              <Select id="roomTypeId" name="roomTypeId" required defaultValue="">
                <option value="" disabled>
                  Choose a type
                </option>
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({naira(t.rate)}/night)
                  </option>
                ))}
              </Select>
            </Field>
            <SubmitButton className="w-full">Add room</SubmitButton>
          </form>
        )}
      </Card>

      {/* Add a room type */}
      <Card>
        <h2 className="mb-3 font-semibold">Add a room type</h2>
        <form ref={typeForm} action={addTypeAction} className="space-y-4">
          <Field label="Name" htmlFor="name">
            <Input id="name" name="name" required placeholder="e.g. Executive Suite" autoComplete="off" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Rate / night (₦)" htmlFor="baseRate">
              <Input id="baseRate" name="baseRate" type="number" min="1" step="500" required placeholder="45000" />
            </Field>
            <Field label="Sleeps" htmlFor="capacity">
              <Input id="capacity" name="capacity" type="number" min="1" step="1" required defaultValue={2} />
            </Field>
          </div>
          <SubmitButton variant="secondary" className="w-full">
            Add room type
          </SubmitButton>
        </form>
      </Card>

      {/* Existing types */}
      {types.length > 0 && (
        <Card>
          <h2 className="mb-3 font-semibold">Room types</h2>
          <ul className="divide-y divide-border">
            {types.map((t) => (
              <li key={t.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="font-medium">{t.name}</span>
                <span className="text-muted-foreground">
                  {naira(t.rate)}/night · sleeps {t.capacity} · {t.rooms} room{t.rooms === 1 ? "" : "s"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
