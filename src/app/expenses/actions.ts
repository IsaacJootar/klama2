"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { canUse } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { naira } from "@/lib/utils";

// Deleting an expense is a manager-only correction.
export async function deleteExpense(formData: FormData) {
  const me = await getCurrentUser();
  if (!me || !canUse(me.role, "admin")) return;

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const expense = await prisma.expense.findUnique({ where: { id } });
  if (!expense) return;

  await prisma.expense.delete({ where: { id } }).catch(() => {});
  await logActivity({
    action: "expense.delete",
    summary: `Removed ${naira(expense.amount)} — ${expense.category}${expense.description ? ` · ${expense.description}` : ""}`,
    entity: "expense",
    entityId: id,
  });
  revalidatePath("/expenses");
}
