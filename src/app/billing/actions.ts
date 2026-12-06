"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { invoiceTotals } from "@/lib/invoice";
import { getActingUserId } from "@/lib/current-user";
import { naira } from "@/lib/utils";

export type BillingState = { ok: boolean; message: string } | null;

const paymentSchema = z.object({
  invoiceId: z.string().trim().min(1),
  amount: z.coerce.number().positive("Enter an amount greater than zero."),
  method: z.enum(["cash", "card", "transfer"]),
  reference: z.string().trim().optional(),
});

export async function recordPayment(_prev: BillingState, formData: FormData): Promise<BillingState> {
  const parsed = paymentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const { invoiceId, amount, method, reference } = parsed.data;

  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { items: true, payments: true },
  });
  if (!invoice) return { ok: false, message: "Invoice not found." };
  if (invoice.status === "void") return { ok: false, message: "This invoice is void." };

  const userId = await getActingUserId();
  const { charges, paid } = invoiceTotals(invoice.items, invoice.payments);

  await prisma.payment.create({
    data: { invoiceId, amount, method, reference: reference || null, userId },
  });

  // Settle once the balance reaches zero (a later charge reopens it).
  if (invoice.status === "open" && paid + amount >= charges) {
    await prisma.invoice.update({ where: { id: invoiceId }, data: { status: "settled" } });
  }

  revalidatePath("/billing");
  revalidatePath(`/billing/${invoiceId}`);
  revalidatePath("/");
  return { ok: true, message: `Payment of ${naira(amount)} recorded.` };
}

const chargeSchema = z.object({
  invoiceId: z.string().trim().min(1),
  description: z.string().trim().min(1, "Describe the charge."),
  amount: z.coerce.number().positive("Enter an amount greater than zero."),
  source: z.enum(["service", "other", "restaurant", "room"]).catch("service"),
});

export async function addCharge(_prev: BillingState, formData: FormData): Promise<BillingState> {
  const parsed = chargeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const { invoiceId, description, amount, source } = parsed.data;

  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) return { ok: false, message: "Invoice not found." };
  if (invoice.status === "void") return { ok: false, message: "This invoice is void." };

  await prisma.invoiceItem.create({ data: { invoiceId, source, description, amount } });

  // A new charge reopens a settled invoice.
  if (invoice.status === "settled") {
    await prisma.invoice.update({ where: { id: invoiceId }, data: { status: "open" } });
  }

  revalidatePath("/billing");
  revalidatePath(`/billing/${invoiceId}`);
  revalidatePath("/");
  return { ok: true, message: `${naira(amount)} charge added.` };
}
