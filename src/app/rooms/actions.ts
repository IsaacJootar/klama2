"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { roomStatusMeta } from "@/lib/room";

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

  revalidatePath("/rooms");
  revalidatePath("/");

  return { ok: true, message: `Room ${room.number} — ${roomStatusMeta(parsed.data.status).label}.` };
}
