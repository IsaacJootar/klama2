"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { nightsBetween, makeReference, rateFor } from "@/lib/reservation";
import { naira } from "@/lib/utils";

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
  guestName: z.string().trim().min(1, "Guest name is required."),
  guestPhone: z.string().trim().optional(),
  guestEmail: z.string().trim().optional(),
  idType: z.string().trim().optional(),
  idNumber: z.string().trim().optional(),
  roomId: z.string().trim().min(1, "Please choose a room."),
  checkIn: z.string().trim().min(1, "Check-in date is required."),
  checkOut: z.string().trim().min(1, "Check-out date is required."),
  market: z.enum(["domestic", "international"]).catch("domestic"),
  channel: z.enum(["front_desk", "phone", "whatsapp", "walk_in", "online"]).catch("front_desk"),
  payment: z.enum(["Pending", "Paid"]).catch("Pending"),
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
    guestName,
    guestPhone,
    guestEmail,
    idType,
    idNumber,
    roomId,
    checkIn,
    checkOut,
    market,
    channel,
    payment,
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

  const room = await prisma.room.findUnique({ where: { id: roomId }, include: { roomType: true } });
  if (!room) {
    return { ok: false, message: "That room no longer exists." };
  }
  if (room.status === "out_of_service") {
    return { ok: false, message: `Room ${room.number} is out of service.` };
  }

  // Prevent double-booking: no active reservation on this room may overlap
  // the requested window ([checkIn, checkOut) half-open).
  const conflict = await prisma.reservation.findFirst({
    where: {
      roomId: room.id,
      status: { in: ["booked", "checked_in"] },
      checkIn: { lt: co },
      checkOut: { gt: ci },
    },
  });
  if (conflict) {
    return { ok: false, message: `Room ${room.number} is already booked for those dates.` };
  }

  const nights = nightsBetween(ci, co);
  const rate = rateFor(room.roomType, market);
  const roomCharge = rate * nights;
  const discountAmount = Math.min(
    roomCharge,
    discountKind === "percent"
      ? Math.round((roomCharge * discountValue) / 100)
      : discountKind === "fixed"
        ? Math.round(discountValue)
        : 0,
  );
  const netTotal = Math.max(0, roomCharge - discountAmount);
  const paidNow = payment === "Paid" && netTotal > 0;

  const guest = await prisma.guest.create({
    data: {
      name: guestName,
      phone: guestPhone || null,
      email: guestEmail || null,
      idType: idType || null,
      idDocument: idNumber || null,
    },
  });

  const reference = await uniqueReference();

  const items: { source: string; description: string; amount: number }[] = [
    {
      source: "room",
      description: `${room.roomType.name} room — ${nights} night${nights > 1 ? "s" : ""}`,
      amount: roomCharge,
    },
  ];
  if (discountAmount > 0) {
    items.push({ source: "discount", description: "Staff discount", amount: -discountAmount });
  }

  await prisma.reservation.create({
    data: {
      guestId: guest.id,
      roomId: room.id,
      reference,
      checkIn: ci,
      checkOut: co,
      status: "booked",
      channel,
      market,
      notes: notes || null,
      invoice: {
        create: {
          guestId: guest.id,
          status: paidNow ? "settled" : "open",
          items: { create: items },
          ...(paidNow ? { payments: { create: { amount: netTotal, method: "cash" } } } : {}),
        },
      },
    },
  });

  revalidatePath("/");
  revalidatePath("/front-desk");
  revalidatePath("/billing");
  return { ok: true, message: `Booking ${reference} created for ${guestName}.` };
}

const idSchema = z.object({ reservationId: z.string().trim().min(1) });

export async function checkInReservation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Missing reservation." };

  const res = await prisma.reservation.findUnique({
    where: { id: parsed.data.reservationId },
    include: { guest: true },
  });
  if (!res) return { ok: false, message: "Reservation not found." };
  if (res.status !== "booked") return { ok: false, message: "Only booked guests can check in." };

  await prisma.$transaction([
    prisma.reservation.update({ where: { id: res.id }, data: { status: "checked_in" } }),
    ...(res.roomId
      ? [prisma.room.update({ where: { id: res.roomId }, data: { status: "occupied" } })]
      : []),
  ]);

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
    include: { guest: true, invoice: { include: { items: true, payments: true } } },
  });
  if (!res) return { ok: false, message: "Reservation not found." };
  if (res.status !== "checked_in") return { ok: false, message: "Only in-house guests can check out." };

  const charges = res.invoice?.items.reduce((s, i) => s + i.amount + i.tax, 0) ?? 0;
  const paid = res.invoice?.payments.reduce((s, p) => s + p.amount, 0) ?? 0;
  const balance = Math.max(0, charges - paid);

  await prisma.$transaction([
    prisma.reservation.update({ where: { id: res.id }, data: { status: "checked_out" } }),
    ...(res.roomId
      ? [prisma.room.update({ where: { id: res.roomId }, data: { status: "dirty" } })]
      : []),
    ...(res.invoice && balance <= 0
      ? [prisma.invoice.update({ where: { id: res.invoice.id }, data: { status: "settled" } })]
      : []),
  ]);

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
