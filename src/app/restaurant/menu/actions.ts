"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";

export type MenuState = { ok: boolean; message: string } | null;

const addSchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  category: z.enum(["food", "drinks", "bar"]),
  price: z.coerce.number().positive("Price must be greater than zero."),
});

export async function addMenuItem(_prev: MenuState, formData: FormData): Promise<MenuState> {
  const parsed = addSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  await prisma.menuItem.create({ data: { ...parsed.data, isAvailable: true } });
  revalidatePath("/restaurant/menu");
  revalidatePath("/restaurant/new");
  return { ok: true, message: `"${parsed.data.name}" added.` };
}

const toggleSchema = z.object({
  id: z.string().trim().min(1),
  available: z.enum(["true", "false"]),
});

export async function toggleMenuItem(_prev: MenuState, formData: FormData): Promise<MenuState> {
  const parsed = toggleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Invalid request." };

  const isAvailable = parsed.data.available === "true";
  const item = await prisma.menuItem.update({
    where: { id: parsed.data.id },
    data: { isAvailable },
  });
  revalidatePath("/restaurant/menu");
  revalidatePath("/restaurant/new");
  return { ok: true, message: `${item.name} ${isAvailable ? "is now available" : "hidden"}.` };
}
