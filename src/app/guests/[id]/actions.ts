"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { canUse } from "@/lib/permissions";
import { ID_TYPES } from "@/lib/reservation";
import { logActivity } from "@/lib/activity";

export type EditGuestState = { ok: false; message: string } | null;

const schema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  phone: z.string().trim().optional(),
  email: z.string().trim().optional(),
  idType: z.string().trim().optional(),
  idDocument: z.string().trim().optional(),
});

export async function updateGuest(
  id: string,
  _prev: EditGuestState,
  formData: FormData,
): Promise<EditGuestState> {
  // Front-desk roles (and managers) maintain the guest directory — authorize
  // in the action, not just the proxy.
  const me = await getCurrentUser();
  if (!me || !canUse(me.role, "front-desk")) return { ok: false, message: "Not authorized." };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const { name } = parsed.data;
  const rawIdType = parsed.data.idType ?? "";
  const idType = (ID_TYPES as readonly string[]).includes(rawIdType) ? rawIdType : null;

  const existing = await prisma.guest.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return { ok: false, message: "Guest not found." };

  await prisma.guest.update({
    where: { id },
    data: {
      name,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      idType,
      idDocument: parsed.data.idDocument || null,
    },
  });

  await logActivity({
    action: "guest.update",
    summary: `Updated guest ${name}`,
    entity: "guest",
    entityId: id,
  });

  revalidatePath("/guests");
  revalidatePath(`/guests/${id}`);
  redirect(`/guests/${id}?updated=1`);
}
