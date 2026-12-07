"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { canUse } from "@/lib/permissions";
import { EXPENSE_CATEGORIES } from "@/lib/expense";
import { logActivity } from "@/lib/activity";
import { naira } from "@/lib/utils";

export type NewExpenseState = { ok: false; message: string } | null;

const schema = z.object({
  amount: z.coerce.number().positive("Enter an amount greater than zero."),
  category: z.enum(EXPENSE_CATEGORIES),
  description: z.string().trim().optional(),
  vendor: z.string().trim().optional(),
  spentAt: z.string().optional(), // yyyy-mm-dd from a date input
});

export async function createExpense(_prev: NewExpenseState, formData: FormData): Promise<NewExpenseState> {
  const me = await getCurrentUser();
  if (!me || !canUse(me.role, "billing")) return { ok: false, message: "Not authorized." };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const { amount, category, description, vendor, spentAt } = parsed.data;

  // Store at local noon so the calendar day doesn't drift across time zones.
  const when = spentAt ? new Date(`${spentAt}T12:00:00`) : undefined;
  if (spentAt && Number.isNaN(when!.getTime())) {
    return { ok: false, message: "Enter a valid date." };
  }

  const created = await prisma.expense.create({
    data: {
      category,
      amount,
      description: description || null,
      vendor: vendor || null,
      ...(when ? { spentAt: when } : {}),
    },
  });

  await logActivity({
    action: "expense.create",
    summary: `${naira(amount)} — ${category}${description ? ` · ${description}` : ""}`,
    entity: "expense",
    entityId: created.id,
  });

  redirect("/expenses?added=1");
}
