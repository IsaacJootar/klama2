"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { nightsBetween, makeReference, rateFor, displayRef } from "@/lib/reservation";
import { naira } from "@/lib/utils";
import { logActivity } from "@/lib/activity";

export type ActionState = { ok: boolean; message: string } | null;

// Generate a reference not already used. Collisions are vanishingly unlikely,
// but the column is unique, so we check and retry before falling back to a
// longer code.
async function uniqueReference(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const ref = makeReference();
    const clash = await prisma.reservation.findUnique({ where: { reference: ref } });
    if (!clash) return ref;
  }
  return makeReference(8);
}

const bookingSchema = z.object({
  guestId: z.string().trim().optional(), // set when booking from an existing profile
  guestName: z.string().trim().min(1, "Guest name is required."),
  guestPhone: z.string().trim().optional(),
  guestEmail: z.string().trim().optional(),
  idType: z.string().trim().optional(),
  idNumber: z.string().trim().optional(),
  roomIds: z.string().trim().optional(),
  roomId: z.string().trim().optional(), // legacy single-room field
  checkIn: z.string().trim().min(1, "Check-in date is required."),
  checkOut: z.string().trim().min(1, "Check-out date is required."),
  market: z.enum(["domestic", "international"]).catch("domestic"),
  channel: z.enum(["front_desk", "phone", "whatsapp", "walk_in", "online"]).catch("front_desk"),
  payment: z.enum(["Pending", "Paid"]).catch("Pending"),
  method: z.enum(["cash", "transfer", "pos"]).catch("cash"), // how a paid-at-desk booking was settled
  checkInNow: z.string().optional(), // "yes" for a walk-in checking in on the spot

  discountKind: z.enum(["none", "percent", "fixed"]).catch("none"),
  discountValue: z.coerce.number().min(0).catch(0),
  notes: z.string().trim().optional(),
});

export async function createBooking(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = bookingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const {
    guestId,
    guestName,
    guestPhone,
    guestEmail,
    idType,
    idNumber,
    roomIds,
    roomId,
    checkIn,
    checkOut,
    market,
    channel,
    payment,
    method,
    checkInNow,
    discountKind,
    discountValue,
    notes,
  } = parsed.data;

  const ci = new Date(checkIn);
  const co = new Date(checkOut);
  if (Number.isNaN(ci.getTime()) || Number.isNaN(co.getTime())) {
    return { ok: false, message: "Please enter valid dates." };
  }
  if (co <= ci) {
    return { ok: false, message: "Check-out must be after check-in." };
  }

  // A walk-in can be checked in the moment it's booked — but only when the
  // arrival is today or earlier (checking in ahead of arrival makes no sense).
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const arrivalDay = new Date(ci);
  arrivalDay.setHours(0, 0, 0, 0);
  const checkInImmediately = checkInNow === "yes" && arrivalDay.getTime() <= startOfToday.getTime();

  const ids = [
    ...new Set(
      (roomIds || roomId || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
  if (ids.length === 0) {
    return { ok: false, message: "Please choose at least one room." };
  }

  const rooms = await prisma.room.findMany({
    where: { id: { in: ids } },
    include: { roomType: true },
  });
  if (rooms.length !== ids.length) {
    return { ok: false, message: "One of the chosen rooms no longer exists." };
  }
  const outOfService = rooms.find((r) => r.status === "out_of_service");
  if (outOfService) {
    return { ok: false, message: `Room ${outOfService.number} is out of service.` };
  }

  // Prevent double-booking: no active reservation may already hold any chosen
  // room over an overlapping window ([checkIn, checkOut) half-open).
  const conflict = await prisma.reservationRoom.findFirst({
    where: {
      roomId: { in: ids },
      reservation: {
        status: { in: ["booked", "checked_in"] },
        checkIn: { lt: co },
        checkOut: { gt: ci },
      },
    },
    include: { room: true },
  });
  if (conflict) {
    return { ok: false, message: `Room ${conflict.room.number} is already booked for those dates.` };
  }

  const nights = nightsBetween(ci, co);
  const byId = new Map(rooms.map((r) => [r.id, r]));
  const ordered = ids.map((id) => byId.get(id)!);

  const items: { source: string; description: string; amount: number }[] = ordered.map((rm) => ({
    source: "room",
    description: `${rm.roomType.name} — Room ${rm.number} · ${nights} night${nights > 1 ? "s" : ""}`,
    amount: rateFor(rm.roomType, market) * nights,
  }));
  const roomCharge = items.reduce((s, it) => s + it.amount, 0);

  const discountAmount = Math.min(
    roomCharge,
    discountKind === "percent"
      ? Math.round((roomCharge * discountValue) / 100)
      : discountKind === "fixed"
        ? Math.round(discountValue)
        : 0,
  );
  if (discountAmount > 0) {
    items.push({ source: "discount", description: "Staff discount", amount: -discountAmount });
  }
  const netTotal = Math.max(0, roomCharge - discountAmount);
  const paidNow = payment === "Paid" && netTotal > 0;

  // Booking from a profile reuses that guest (keeping stay history on one
  // record); supplied values update the profile, blanks leave it untouched.
  // Otherwise a fresh guest is created.
  let guest:
    | Awaited<ReturnType<typeof prisma.guest.create>>
    | null = null;
  if (guestId) {
    const existing = await prisma.guest.findUnique({ where: { id: guestId } });
    if (existing) {
      guest = await prisma.guest.update({
        where: { id: existing.id },
        data: {
          name: guestName,
          phone: guestPhone || existing.phone,
          email: guestEmail || existing.email,
          idType: idType || existing.idType,
          idDocument: idNumber || existing.idDocument,
        },
      });
    }
  }
  if (!guest) {
    guest = await prisma.guest.create({
      data: {
        name: guestName,
        phone: guestPhone || null,
        email: guestEmail || null,
        idType: idType || null,
        idDocument: idNumber || null,
      },
    });
  }

  const reference = await uniqueReference();

  const reservation = await prisma.reservation.create({
    data: {
      guestId: guest.id,
      roomId: ordered[0].id, // primary room (first) for legacy read surfaces
      reference,
      checkIn: ci,
      checkOut: co,
      status: checkInImmediately ? "checked_in" : "booked",
      channel,
      market,
      notes: notes || null,
      rooms: { create: ordered.map((rm) => ({ roomId: rm.id })) },
      invoice: {
        create: {
          guestId: guest.id,
          status: paidNow ? "settled" : "open",
          items: { create: items },
          ...(paidNow ? { payments: { create: { amount: netTotal, method } } } : {}),
        },
      },
    },
  });

  const roomsLabel = ordered.length === 1 ? `Room ${ordered[0].number}` : `${ordered.length} rooms`;
  await logActivity({
    action: "booking.create",
    summary: `Booked ${reference} for ${guest.name} · ${roomsLabel}`,
    entity: "reservation",
    entityId: reservation.id,
  });

  // Walk-in: flip the rooms to occupied and record the check-in too.
  if (checkInImmediately) {
    await prisma.room.updateMany({ where: { id: { in: ids } }, data: { status: "occupied" } });
    await logActivity({
      action: "reservation.check_in",
      summary: `Checked in ${guest.name} · ${reference}`,
      entity: "reservation",
      entityId: reservation.id,
    });
    revalidatePath("/rooms");
  }

  revalidatePath("/");
  revalidatePath("/front-desk");
  revalidatePath("/billing");
  // Land on the reservations list with a flash the client turns into a toast.
  const flash = `/front-desk?booked=${encodeURIComponent(reference)}&rooms=${encodeURIComponent(roomsLabel)}`;
  redirect(checkInImmediately ? `${flash}&checkedIn=1` : flash);
}

const idSchema = z.object({ reservationId: z.string().trim().min(1) });

export async function checkInReservation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Missing reservation." };

  const res = await prisma.reservation.findUnique({
    where: { id: parsed.data.reservationId },
    include: { guest: true, rooms: true },
  });
  if (!res) return { ok: false, message: "Reservation not found." };
  if (res.status !== "booked") return { ok: false, message: "Only booked guests can check in." };

  const roomIds = res.rooms.length ? res.rooms.map((r) => r.roomId) : res.roomId ? [res.roomId] : [];

  await prisma.$transaction([
    prisma.reservation.update({ where: { id: res.id }, data: { status: "checked_in" } }),
    ...roomIds.map((id) => prisma.room.update({ where: { id }, data: { status: "occupied" } })),
  ]);

  await logActivity({
    action: "reservation.check_in",
    summary: `Checked in ${res.guest.name} · ${displayRef(res)}`,
    entity: "reservation",
    entityId: res.id,
  });

  revalidatePath("/");
  revalidatePath("/front-desk");
  revalidatePath("/rooms");
  return { ok: true, message: `${res.guest.name} checked in.` };
}

export async function checkOutReservation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Missing reservation." };

  const res = await prisma.reservation.findUnique({
    where: { id: parsed.data.reservationId },
    include: { guest: true, rooms: true, invoice: { include: { items: true, payments: true } } },
  });
  if (!res) return { ok: false, message: "Reservation not found." };
  if (res.status !== "checked_in") return { ok: false, message: "Only in-house guests can check out." };

  const charges = res.invoice?.items.reduce((s, i) => s + i.amount + i.tax, 0) ?? 0;
  const paid = res.invoice?.payments.reduce((s, p) => s + p.amount, 0) ?? 0;
  const balance = Math.max(0, charges - paid);
  const roomIds = res.rooms.length ? res.rooms.map((r) => r.roomId) : res.roomId ? [res.roomId] : [];

  await prisma.$transaction([
    prisma.reservation.update({ where: { id: res.id }, data: { status: "checked_out" } }),
    ...roomIds.map((id) => prisma.room.update({ where: { id }, data: { status: "dirty" } })),
    ...(res.invoice && balance <= 0
      ? [prisma.invoice.update({ where: { id: res.invoice.id }, data: { status: "settled" } })]
      : []),
  ]);

  await logActivity({
    action: "reservation.check_out",
    summary:
      balance > 0
        ? `Checked out ${res.guest.name} · ${displayRef(res)} — ${naira(balance)} outstanding`
        : `Checked out ${res.guest.name} · ${displayRef(res)}`,
    entity: "reservation",
    entityId: res.id,
  });

  revalidatePath("/");
  revalidatePath("/front-desk");
  revalidatePath("/rooms");
  revalidatePath("/billing");

  return {
    ok: true,
    message:
      balance > 0
        ? `${res.guest.name} checked out — ${naira(balance)} still outstanding.`
        : `${res.guest.name} checked out.`,
  };
}
