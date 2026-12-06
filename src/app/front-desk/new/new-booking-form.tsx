"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { createBooking, type ActionState } from "../actions";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn, naira } from "@/lib/utils";

type Busy = { from: string; to: string };
type RoomOption = { id: string; number: string; type: string; rate: number; busy: Busy[] };

function iso(date: Date) {
  return date.toISOString().slice(0, 10);
}

const QUICK_NIGHTS = [1, 2, 3, 5, 7];

function overlaps(aFrom: number, aTo: number, bFrom: number, bTo: number) {
  return aFrom < bTo && bFrom < aTo;
}

export function NewBookingForm({
  rooms,
  preselectRoomId,
}: {
  rooms: RoomOption[];
  preselectRoomId?: string;
}) {
  const router = useRouter();
  const [state, formAction] = useActionState<ActionState, FormData>(createBooking, null);

  const today = useMemo(() => new Date(), []);
  const tomorrow = useMemo(() => new Date(Date.now() + 86_400_000), []);

  const [roomId, setRoomId] = useState(preselectRoomId ?? "");
  const [checkIn, setCheckIn] = useState(iso(today));
  const [checkOut, setCheckOut] = useState(iso(tomorrow));

  const nights = useMemo(() => {
    const ms = new Date(checkOut).getTime() - new Date(checkIn).getTime();
    return Math.max(0, Math.round(ms / 86_400_000));
  }, [checkIn, checkOut]);

  // Quick-pick a stay length: set check-out N nights after check-in. Parses the
  // date parts locally to avoid timezone drift.
  function setStay(n: number) {
    const [y, m, d] = checkIn.split("-").map(Number);
    const out = new Date(y, m - 1, d + n);
    const mm = String(out.getMonth() + 1).padStart(2, "0");
    const dd = String(out.getDate()).padStart(2, "0");
    setCheckOut(`${out.getFullYear()}-${mm}-${dd}`);
  }

  // Only rooms whose existing bookings don't overlap the chosen dates.
  const availableRooms = useMemo(() => {
    if (nights <= 0) return [];
    const ci = new Date(checkIn).getTime();
    const co = new Date(checkOut).getTime();
    return rooms.filter(
      (r) => !r.busy.some((b) => overlaps(ci, co, Date.parse(b.from), Date.parse(b.to))),
    );
  }, [rooms, checkIn, checkOut, nights]);

  // If the chosen room becomes unavailable after a date change, clear it.
  useEffect(() => {
    if (roomId && !availableRooms.some((r) => r.id === roomId)) setRoomId("");
  }, [availableRooms, roomId]);

  const selectedRoom = availableRooms.find((r) => r.id === roomId);
  const estimate = selectedRoom && nights > 0 ? selectedRoom.rate * nights : 0;

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      router.push("/front-desk");
    } else {
      toast.error(state.message);
    }
  }, [state, router]);

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">New booking</h1>
        <Link href="/front-desk" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          Cancel
        </Link>
      </header>

      <form action={formAction}>
        <Card className="space-y-4">
          <Field label="Guest name" htmlFor="guestName">
            <Input id="guestName" name="guestName" required placeholder="e.g. Amaka Obi" autoComplete="off" />
          </Field>

          <Field label="Phone" htmlFor="guestPhone" hint="Optional">
            <Input id="guestPhone" name="guestPhone" type="tel" placeholder="080..." autoComplete="off" />
          </Field>

          <Field label="Room" htmlFor="roomId">
            <Select id="roomId" name="roomId" required value={roomId} onChange={(e) => setRoomId(e.target.value)}>
              <option value="" disabled>
                {nights <= 0
                  ? "Pick dates first"
                  : availableRooms.length
                    ? "Choose a room"
                    : "No rooms free for these dates"}
              </option>
              {availableRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Room {r.number} — {r.type} ({naira(r.rate)}/night)
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Check-in" htmlFor="checkIn">
              <Input id="checkIn" name="checkIn" type="date" required value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
            </Field>
            <Field label="Check-out" htmlFor="checkOut">
              <Input id="checkOut" name="checkOut" type="date" required value={checkOut} min={checkIn} onChange={(e) => setCheckOut(e.target.value)} />
            </Field>
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium text-foreground">Quick stay</p>
            <div className="flex flex-wrap gap-2">
              {QUICK_NIGHTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setStay(n)}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-sm transition-colors",
                    nights === n
                      ? "border-brand-600 bg-brand-50 font-medium text-brand-700"
                      : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {n} night{n > 1 ? "s" : ""}
                </button>
              ))}
            </div>
          </div>

          <Field label="Booking source" htmlFor="channel">
            <Select id="channel" name="channel" defaultValue="front_desk">
              <option value="front_desk">Front desk (walk-in)</option>
              <option value="phone">Phone</option>
              <option value="online">Online</option>
            </Select>
          </Field>

          <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2.5 text-sm">
            <span className="text-muted-foreground">
              {nights > 0 ? `${nights} night${nights > 1 ? "s" : ""}` : "Select dates"}
            </span>
            <span className="font-semibold">{naira(estimate)}</span>
          </div>

          <SubmitButton className="w-full" size="lg" disabled={availableRooms.length === 0}>
            Create booking
          </SubmitButton>
        </Card>
      </form>
    </div>
  );
}
