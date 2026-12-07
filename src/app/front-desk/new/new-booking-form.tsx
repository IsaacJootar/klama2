"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { createBooking, type ActionState } from "../actions";
import { Card } from "@/components/ui/card";
import { Label, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn, naira } from "@/lib/utils";
import {
  rateFor,
  CHANNELS,
  CHANNEL_LABEL,
  ID_TYPES,
  ID_TYPE_LABEL,
  type BookingMarket,
} from "@/lib/reservation";

type Busy = { from: string; to: string };
type RoomLite = { id: string; number: string; busy: Busy[] };
type RoomTypeLite = {
  id: string;
  name: string;
  baseRate: number;
  intlRate: number | null;
  capacity: number;
  rooms: RoomLite[];
};

const QUICK_NIGHTS = [1, 2, 3, 5, 7];
const STEPS = ["Dates", "Rooms", "Guest", "Review"] as const;

function iso(date: Date) {
  return date.toISOString().slice(0, 10);
}

function overlaps(aFrom: number, aTo: number, bFrom: number, bTo: number) {
  return aFrom < bTo && bFrom < aTo;
}

function longDate(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d).toLocaleDateString("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

type PreGuest = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  idType: string | null;
  idDocument: string | null;
};

export function NewBookingForm({
  roomTypes,
  preselectRoomId,
  preGuest,
}: {
  roomTypes: RoomTypeLite[];
  preselectRoomId?: string;
  preGuest?: PreGuest;
}) {
  const router = useRouter();
  const [state, formAction] = useActionState<ActionState, FormData>(createBooking, null);

  const today = useMemo(() => new Date(), []);
  const tomorrow = useMemo(() => new Date(Date.now() + 86_400_000), []);

  const [checkIn, setCheckIn] = useState(iso(today));
  const [checkOut, setCheckOut] = useState(iso(tomorrow));
  const [market, setMarket] = useState<BookingMarket>("domestic");
  const [selectedIds, setSelectedIds] = useState<string[]>(preselectRoomId ? [preselectRoomId] : []);
  const [guestName, setGuestName] = useState(preGuest?.name ?? "");
  const [discountKind, setDiscountKind] = useState<"none" | "percent" | "fixed">("none");
  const [discountValue, setDiscountValue] = useState("");
  const [checkInNow, setCheckInNow] = useState(false);
  const [payment, setPayment] = useState<"Pending" | "Paid">("Pending");

  // A walk-in can be checked in on the spot only when arriving today (or earlier).
  const canWalkIn = checkIn <= iso(today);

  const nights = useMemo(() => {
    const ms = new Date(checkOut).getTime() - new Date(checkIn).getTime();
    return Math.max(0, Math.round(ms / 86_400_000));
  }, [checkIn, checkOut]);

  function setStay(n: number) {
    const [y, m, d] = checkIn.split("-").map(Number);
    const out = new Date(y, m - 1, d + n);
    const mm = String(out.getMonth() + 1).padStart(2, "0");
    const dd = String(out.getDate()).padStart(2, "0");
    setCheckOut(`${out.getFullYear()}-${mm}-${dd}`);
  }

  // Rooms of each type that are free for the chosen window.
  const freeRooms = useMemo(() => {
    const ci = new Date(checkIn).getTime();
    const co = new Date(checkOut).getTime();
    const map = new Map<string, RoomLite[]>();
    for (const t of roomTypes) {
      map.set(
        t.id,
        nights <= 0
          ? []
          : t.rooms.filter(
              (r) => !r.busy.some((b) => overlaps(ci, co, Date.parse(b.from), Date.parse(b.to))),
            ),
      );
    }
    return map;
  }, [roomTypes, checkIn, checkOut, nights]);

  // Resolve a room id to its room + type.
  function resolve(id: string) {
    for (const t of roomTypes) {
      const r = t.rooms.find((rm) => rm.id === id);
      if (r) return { room: r, type: t };
    }
    return null;
  }

  // Drop any selected room that stops being free after a date change.
  useEffect(() => {
    setSelectedIds((prev) => {
      const next = prev.filter((id) => {
        const hit = resolve(id);
        if (!hit) return false;
        return (freeRooms.get(hit.type.id) ?? []).some((r) => r.id === id);
      });
      return next.length === prev.length ? prev : next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [freeRooms]);

  const selectedSet = new Set(selectedIds);
  const lines = selectedIds
    .map((id) => {
      const hit = resolve(id);
      return hit ? { id, room: hit.room, type: hit.type, rate: rateFor(hit.type, market) } : null;
    })
    .filter((l): l is NonNullable<typeof l> => l !== null);

  const roomCharge = lines.reduce((s, l) => s + l.rate * nights, 0);
  const discountAmount =
    discountKind === "percent"
      ? Math.round((roomCharge * (Number(discountValue) || 0)) / 100)
      : discountKind === "fixed"
        ? Number(discountValue) || 0
        : 0;
  const total = Math.max(0, roomCharge - discountAmount);

  const step = nights <= 0 ? 1 : selectedIds.length === 0 ? 2 : !guestName.trim() ? 3 : 4;

  function addRoom(typeId: string) {
    const free = freeRooms.get(typeId) ?? [];
    const next = free.find((r) => !selectedSet.has(r.id));
    if (next) setSelectedIds((prev) => [...prev, next.id]);
  }

  function removeRoom(id: string) {
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  }

  function swapRoom(oldId: string, newId: string) {
    setSelectedIds((prev) => prev.map((x) => (x === oldId ? newId : x)));
  }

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
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Reservations
          </p>
          <h1 className="text-2xl font-bold tracking-tight">New booking</h1>
        </div>
        <div className="flex gap-2">
          <Link
            href="/rooms"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Room board
          </Link>
          <Link
            href="/front-desk"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            All reservations
          </Link>
        </div>
      </header>

      {/* Step progress */}
      <ol className="flex flex-wrap items-center gap-2 text-sm">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const done = n < step;
          const current = n === step;
          return (
            <li key={label} className="flex items-center gap-2">
              <span
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3 py-1 font-medium",
                  current
                    ? "bg-brand-600 text-white"
                    : done
                      ? "bg-brand-50 text-brand-700"
                      : "bg-muted text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full text-xs",
                    current ? "bg-white/25" : done ? "bg-brand-600 text-white" : "bg-surface",
                  )}
                >
                  {n}
                </span>
                {label}
              </span>
              {n < STEPS.length && <span className="text-muted-foreground">·</span>}
            </li>
          );
        })}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* Left: dates + room types */}
        <div className="space-y-6">
          <Card className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="checkIn">Arrival</Label>
                <Input
                  id="checkIn"
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="checkOut">Departure</Label>
                <Input
                  id="checkOut"
                  type="date"
                  value={checkOut}
                  min={checkIn}
                  onChange={(e) => setCheckOut(e.target.value)}
                />
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-sm font-medium">Stay</p>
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

            <div>
              <p className="mb-1.5 text-sm font-medium">Booking market</p>
              <div className="inline-flex rounded-lg border border-border p-1">
                {(["domestic", "international"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMarket(m)}
                    className={cn(
                      "rounded-md px-4 py-1.5 text-sm font-medium capitalize transition-colors",
                      market === m
                        ? "bg-brand-600 text-white"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Decides which room rate applies (both in ₦). Use International for guests who live
                outside Nigeria.
              </p>
            </div>
          </Card>

          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold">Available room types</h2>
              <span className="text-xs text-muted-foreground">
                {nights > 0
                  ? `${longDate(checkIn)} → ${longDate(checkOut)} · ${nights} night${nights > 1 ? "s" : ""}`
                  : "Pick dates to see availability"}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Add as many rooms as you need — they all go into one reservation.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {roomTypes.map((t) => {
                const free = freeRooms.get(t.id) ?? [];
                const addedOfType = lines.filter((l) => l.type.id === t.id).length;
                const canAdd = free.some((r) => !selectedSet.has(r.id));
                const typeRate = rateFor(t, market);
                return (
                  <Card key={t.id} className="flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold">{t.name}</h3>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
                          free.length > 0
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700",
                        )}
                      >
                        {nights <= 0 ? "—" : free.length > 0 ? `${free.length} free` : "None free"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">Sleeps {t.capacity}</p>
                    <p className="mt-auto">
                      <span className="text-lg font-bold tracking-tight">{naira(typeRate)}</span>
                      <span className="text-xs text-muted-foreground"> / night</span>
                    </p>
                    <button
                      type="button"
                      disabled={!canAdd}
                      onClick={() => addRoom(t.id)}
                      className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
                    >
                      {addedOfType > 0 ? `Add another (${addedOfType} added)` : "Add room"}
                    </button>
                  </Card>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: your selection + guest form */}
        <aside className="h-fit lg:sticky lg:top-5">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Your selection
              </p>
              {lines.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-sm font-medium text-muted-foreground hover:text-foreground"
                >
                  Clear
                </button>
              )}
            </div>

            {lines.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-12 text-center">
                <p className="font-medium">Add a room to begin</p>
                <p className="px-6 text-sm text-muted-foreground">
                  Your rooms, guest details and price will appear here.
                </p>
              </div>
            ) : (
              <>
                <div>
                  <p className="text-sm font-semibold">
                    {lines.length} room{lines.length > 1 ? "s" : ""} · {nights} night
                    {nights > 1 ? "s" : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {longDate(checkIn)} → {longDate(checkOut)}
                  </p>
                </div>

                <ul className="divide-y divide-border border-y border-border">
                  {lines.map((l) => {
                    // Rooms of this type free for the dates and not taken by another line.
                    const swapOptions = (freeRooms.get(l.type.id) ?? []).filter(
                      (r) => r.id === l.id || !selectedSet.has(r.id),
                    );
                    return (
                      <li key={l.id} className="flex items-start justify-between gap-2 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{l.type.name}</p>
                          <div className="mt-1 flex items-center gap-2">
                            <select
                              aria-label="Choose room"
                              value={l.id}
                              onChange={(e) => swapRoom(l.id, e.target.value)}
                              className="rounded-md border border-border bg-surface px-2 py-1 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                            >
                              {swapOptions.map((r) => (
                                <option key={r.id} value={r.id}>
                                  Room {r.number}
                                </option>
                              ))}
                            </select>
                            <span className="text-xs text-muted-foreground">
                              {naira(l.rate)} × {nights}
                            </span>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-sm font-semibold tabular-nums">
                            {naira(l.rate * nights)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeRoom(l.id)}
                            className="text-xs font-medium text-red-600 hover:text-red-700"
                          >
                            Remove
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="tabular-nums">{naira(roomCharge)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Staff discount</span>
                      <span className="tabular-nums text-emerald-700">−{naira(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-border pt-2">
                    <span className="text-sm font-medium">Total</span>
                    <span className="text-xl font-bold tabular-nums">{naira(total)}</span>
                  </div>
                </div>

                <form action={formAction} className="space-y-3">
                  {preGuest ? <input type="hidden" name="guestId" value={preGuest.id} /> : null}
                  <input type="hidden" name="roomIds" value={selectedIds.join(",")} />
                  <input type="hidden" name="checkIn" value={checkIn} />
                  <input type="hidden" name="checkOut" value={checkOut} />
                  <input type="hidden" name="market" value={market} />

                  <div>
                    <Label htmlFor="guestName">Guest name</Label>
                    <Input
                      id="guestName"
                      name="guestName"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="e.g. Amaka Obi"
                      autoComplete="off"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="guestPhone">Phone</Label>
                      <Input
                        id="guestPhone"
                        name="guestPhone"
                        type="tel"
                        defaultValue={preGuest?.phone ?? ""}
                        placeholder="080..."
                        autoComplete="off"
                      />
                    </div>
                    <div>
                      <Label htmlFor="guestEmail">Email</Label>
                      <Input
                        id="guestEmail"
                        name="guestEmail"
                        type="email"
                        defaultValue={preGuest?.email ?? ""}
                        placeholder="Optional"
                        autoComplete="off"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="idType">ID type</Label>
                      <Select id="idType" name="idType" defaultValue={preGuest?.idType ?? ""}>
                        <option value="">Not taken yet</option>
                        {ID_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {ID_TYPE_LABEL[t]}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="idNumber">ID number</Label>
                      <Input
                        id="idNumber"
                        name="idNumber"
                        defaultValue={preGuest?.idDocument ?? ""}
                        placeholder="Optional"
                        autoComplete="off"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="channel">Booked via</Label>
                      <Select id="channel" name="channel" defaultValue="front_desk">
                        {CHANNELS.map((c) => (
                          <option key={c} value={c}>
                            {CHANNEL_LABEL[c]}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="payment">Payment</Label>
                      <Select
                        id="payment"
                        name="payment"
                        value={payment}
                        onChange={(e) => setPayment(e.target.value as "Pending" | "Paid")}
                      >
                        <option value="Pending">Pending — pay later</option>
                        <option value="Paid">Paid — received at desk</option>
                      </Select>
                    </div>
                  </div>

                  {payment === "Paid" && (
                    <div>
                      <Label htmlFor="method">How paid</Label>
                      <Select id="method" name="method" defaultValue="cash">
                        <option value="cash">Cash</option>
                        <option value="transfer">Bank transfer</option>
                        <option value="pos">POS</option>
                      </Select>
                    </div>
                  )}

                  {canWalkIn && (
                    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-muted/40 p-3">
                      <input
                        type="checkbox"
                        name="checkInNow"
                        value="yes"
                        checked={checkInNow}
                        onChange={(e) => setCheckInNow(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
                      />
                      <span className="text-sm">
                        <span className="font-medium">Check this guest in now</span>
                        <span className="block text-xs text-muted-foreground">
                          Walk-in — mark the room occupied right away, no separate check-in step.
                        </span>
                      </span>
                    </label>
                  )}

                  <div>
                    <Label htmlFor="discountKind">Staff discount</Label>
                    <div className="grid grid-cols-2 gap-3">
                      <Select
                        id="discountKind"
                        name="discountKind"
                        value={discountKind}
                        onChange={(e) =>
                          setDiscountKind(e.target.value as "none" | "percent" | "fixed")
                        }
                      >
                        <option value="none">No discount</option>
                        <option value="percent">Percentage (%)</option>
                        <option value="fixed">Fixed amount (₦)</option>
                      </Select>
                      {discountKind !== "none" && (
                        <Input
                          name="discountValue"
                          type="number"
                          min="0"
                          step="1"
                          value={discountValue}
                          onChange={(e) => setDiscountValue(e.target.value)}
                          placeholder={discountKind === "percent" ? "e.g. 10" : "e.g. 5000"}
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="notes">Special requests</Label>
                    <textarea
                      id="notes"
                      name="notes"
                      rows={2}
                      placeholder="Late arrival, airport pickup, allergies..."
                      className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1"
                    />
                  </div>

                  <SubmitButton
                    className="w-full"
                    size="lg"
                    disabled={nights <= 0 || selectedIds.length === 0}
                  >
                    {checkInNow && canWalkIn ? "Confirm & check in" : "Confirm booking"} · {naira(total)}
                  </SubmitButton>
                </form>
              </>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
