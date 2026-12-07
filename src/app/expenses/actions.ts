"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { canUse } from "@/lib/permissions";

// Deleting an expense is a manager-only correction.
export async function deleteExpense(formData: FormData) {
  const me = await getCurrentUser();
  if (!me || !canUse(me.role, "admin")) return;

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await prisma.expense.delete({ where: { id } }).catch(() => {});
  revalidatePath("/expenses");
}
