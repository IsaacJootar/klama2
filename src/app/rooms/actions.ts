"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { roomStatusMeta } from "@/lib/room";
import { logActivity } from "@/lib/activity";

export type RoomActionState = { ok: boolean; message: string } | null;

const statusSchema = z.object({
  roomId: z.string().trim().min(1),
  status: z.enum(["ready", "dirty", "cleaning", "inspection", "out_of_service"]),
});

export async function updateRoomStatus(_prev: RoomActionState, formData: FormData): Promise<RoomActionState> {
  const parsed = statusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Invalid request." };

  const room = await prisma.room.findUnique({ where: { id: parsed.data.roomId } });
  if (!room) return { ok: false, message: "Room not found." };
  if (room.status === "occupied") {
    return { ok: false, message: `Room ${room.number} is occupied — check the guest out first.` };
  }

  await prisma.room.update({ where: { id: room.id }, data: { status: parsed.data.status } });

  await logActivity({
    action: "housekeeping.status",
    summary: `Room ${room.number} → ${roomStatusMeta(parsed.data.status).label}`,
    entity: "room",
    entityId: room.id,
  });

  revalidatePath("/rooms");
  revalidatePath("/rooms/housekeeping");
  revalidatePath("/");

  return { ok: true, message: `Room ${room.number} — ${roomStatusMeta(parsed.data.status).label}.` };
}

const roomTypeSchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  baseRate: z.coerce.number().positive("Rate must be greater than zero."),
  capacity: z.coerce.number().int().positive("Capacity must be at least 1."),
});

export async function addRoomType(_prev: RoomActionState, formData: FormData): Promise<RoomActionState> {
  const parsed = roomTypeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  await prisma.roomType.create({ data: parsed.data });
  revalidatePath("/rooms");
  revalidatePath("/rooms/manage");
  revalidatePath("/front-desk/new");
  return { ok: true, message: `Room type "${parsed.data.name}" added.` };
}

const roomSchema = z.object({
  number: z.string().trim().min(1, "Room number is required."),
  roomTypeId: z.string().trim().min(1, "Please choose a room type."),
});

export async function addRoom(_prev: RoomActionState, formData: FormData): Promise<RoomActionState> {
  const parsed = roomSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const { number, roomTypeId } = parsed.data;

  const type = await prisma.roomType.findUnique({ where: { id: roomTypeId } });
  if (!type) return { ok: false, message: "That room type no longer exists." };

  const existing = await prisma.room.findUnique({ where: { number } });
  if (existing) return { ok: false, message: `Room ${number} already exists.` };

  await prisma.room.create({ data: { number, roomTypeId, status: "ready" } });
  revalidatePath("/rooms");
  revalidatePath("/rooms/manage");
  revalidatePath("/");
  return { ok: true, message: `Room ${number} added.` };
}
