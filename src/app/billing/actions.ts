"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { invoiceTotals } from "@/lib/invoice";
import { getActingUserId } from "@/lib/current-user";
import { logActivity } from "@/lib/activity";
import { methodLabel } from "@/lib/payment";
import { naira } from "@/lib/utils";
import { getUsableProviders, type PaymentProvider } from "@/lib/settings";
import { initializePayment } from "@/lib/payments";

export type BillingState = { ok: boolean; message: string } | null;

const paymentSchema = z.object({
  invoiceId: z.string().trim().min(1),
  amount: z.coerce.number().positive("Enter an amount greater than zero."),
  method: z.enum(["cash", "card", "transfer", "pos"]),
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
    include: { items: true, payments: true, guest: true },
  });
  if (!invoice) return { ok: false, message: "Invoice not found." };
  if (invoice.status === "void") return { ok: false, message: "This invoice is void." };

  const userId = await getActingUserId();
  const { charges, paid } = invoiceTotals(invoice.items, invoice.payments);

  await prisma.payment.create({
    data: { invoiceId, amount, method, reference: reference || null, userId },
  });

  await logActivity({
    action: "payment.record",
    summary: `${naira(amount)} ${methodLabel(method)} from ${invoice.guest.name}`,
    entity: "invoice",
    entityId: invoiceId,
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

  await logActivity({
    action: "charge.add",
    summary: `${naira(amount)} charge — ${description}`,
    entity: "invoice",
    entityId: invoiceId,
  });

  // A new charge reopens a settled invoice.
  if (invoice.status === "settled") {
    await prisma.invoice.update({ where: { id: invoiceId }, data: { status: "open" } });
  }

  revalidatePath("/billing");
  revalidatePath(`/billing/${invoiceId}`);
  revalidatePath("/");
  return { ok: true, message: `${naira(amount)} charge added.` };
}

// ── Cashier shift ──

async function expectedDrawer(openedAt: Date, openingFloat: number) {
  const cashPayments = await prisma.payment.findMany({
    where: { method: "cash", paidAt: { gte: openedAt } },
    select: { amount: true },
  });
  return openingFloat + cashPayments.reduce((s, p) => s + p.amount, 0);
}

const openShiftSchema = z.object({
  openingFloat: z.coerce.number().min(0, "Opening float can't be negative."),
});

export async function openShift(_prev: BillingState, formData: FormData): Promise<BillingState> {
  const parsed = openShiftSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }

  const existing = await prisma.cashierShift.findFirst({ where: { closedAt: null } });
  if (existing) return { ok: false, message: "A shift is already open." };

  const userId = await getActingUserId();
  if (!userId) return { ok: false, message: "No staff user on record." };

  await prisma.cashierShift.create({ data: { userId, openingFloat: parsed.data.openingFloat } });
  revalidatePath("/billing");
  revalidatePath("/");
  return { ok: true, message: "Shift opened." };
}

const closeShiftSchema = z.object({
  countedCash: z.coerce.number().min(0, "Counted cash can't be negative."),
});

export async function closeShift(_prev: BillingState, formData: FormData): Promise<BillingState> {
  const parsed = closeShiftSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }

  const shift = await prisma.cashierShift.findFirst({
    where: { closedAt: null },
    orderBy: { openedAt: "desc" },
  });
  if (!shift) return { ok: false, message: "No open shift to close." };

  const expected = await expectedDrawer(shift.openedAt, shift.openingFloat);
  const variance = parsed.data.countedCash - expected;

  await prisma.cashierShift.update({
    where: { id: shift.id },
    data: { closedAt: new Date(), countedCash: parsed.data.countedCash, variance },
  });

  revalidatePath("/billing");
  revalidatePath("/");

  const message =
    variance === 0
      ? "Shift closed — drawer balances exactly."
      : variance > 0
        ? `Shift closed — ${naira(variance)} over.`
        : `Shift closed — ${naira(Math.abs(variance))} short.`;
  return { ok: true, message };
}

// ── Online payment (Paystack / Flutterwave) ──

export type PayInitState = { ok: true; url: string } | { ok: false; message: string } | null;

export async function startOnlinePayment(_prev: PayInitState, formData: FormData): Promise<PayInitState> {
  const provider = String(formData.get("provider") ?? "") as PaymentProvider;
  const invoiceId = String(formData.get("invoiceId") ?? "").trim();
  if (!invoiceId) return { ok: false, message: "Missing invoice." };

  const usable = await getUsableProviders();
  if (!usable.includes(provider)) {
    return { ok: false, message: "That gateway isn't available." };
  }

  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { items: true, payments: true, guest: true },
  });
  if (!invoice) return { ok: false, message: "Invoice not found." };

  const { balance } = invoiceTotals(invoice.items, invoice.payments);
  if (balance <= 0) return { ok: false, message: "This invoice has nothing to pay." };

  // invoiceId is recoverable from the reference prefix at verify time.
  const reference = `${invoiceId}--${crypto.randomUUID()}`;
  const email = invoice.guest.email || `${invoice.guest.id}@guest.hotel.local`;
  const base = process.env.APP_URL || "http://localhost:3000";
  const callbackUrl = `${base}/api/payments/callback?provider=${provider}`;

  const init = await initializePayment(provider, { amount: balance, email, reference, callbackUrl });
  if (!init.ok) return { ok: false, message: init.error };

  return { ok: true, url: init.authorizationUrl };
}
