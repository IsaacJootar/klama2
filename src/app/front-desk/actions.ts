"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { nightsBetween } from "@/lib/reservation";

export type ActionState = { ok: boolean; message: string } | null;

const bookingSchema = z.object({
  guestName: z.string().trim().min(1, "Guest name is required."),
  guestPhone: z.string().trim().optional(),
  roomId: z.string().trim().min(1, "Please choose a room."),
  checkIn: z.string().trim().min(1, "Check-in date is required."),
  checkOut: z.string().trim().min(1, "Check-out date is required."),
  channel: z.enum(["front_desk", "online", "phone"]).catch("front_desk"),
});

export async function createBooking(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = bookingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const { guestName, guestPhone, roomId, checkIn, checkOut, channel } = parsed.data;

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
  if (room.status !== "ready") {
    return { ok: false, message: `Room ${room.number} is not available.` };
  }

  const nights = nightsBetween(ci, co);

  const guest = await prisma.guest.create({
    data: { name: guestName, phone: guestPhone || null },
  });

  await prisma.reservation.create({
    data: {
      guestId: guest.id,
      roomId: room.id,
      checkIn: ci,
      checkOut: co,
      status: "booked",
      channel,
      invoice: {
        create: {
          guestId: guest.id,
          status: "open",
          items: {
            create: {
              source: "room",
              description: `${room.roomType.name} room — ${nights} night${nights > 1 ? "s" : ""}`,
              amount: room.roomType.baseRate * nights,
            },
          },
        },
      },
    },
  });

  revalidatePath("/");
  revalidatePath("/front-desk");
  return { ok: true, message: `Booking created for ${guestName}.` };
}
