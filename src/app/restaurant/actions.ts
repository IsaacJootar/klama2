"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { naira } from "@/lib/utils";

export type OrderState = { ok: boolean; message: string } | null;

export async function createOrder(_prev: OrderState, formData: FormData): Promise<OrderState> {
  const invoiceId = String(formData.get("invoiceId") ?? "").trim();
  if (!invoiceId) return { ok: false, message: "Choose who to charge." };

  // Each "line" is "<menuItemId>:<qty>".
  const requested = formData
    .getAll("line")
    .map((l) => String(l).split(":"))
    .map(([id, qty]) => ({ id, qty: parseInt(qty ?? "", 10) }))
    .filter((x) => x.id && Number.isFinite(x.qty) && x.qty > 0);

  if (requested.length === 0) return { ok: false, message: "Add at least one item." };

  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId }, include: { guest: true } });
  if (!invoice) return { ok: false, message: "Invoice not found." };
  if (invoice.status === "void") return { ok: false, message: "That invoice is void." };

  const menuItems = await prisma.menuItem.findMany({
    where: { id: { in: requested.map((r) => r.id) }, isAvailable: true },
  });
  const byId = new Map(menuItems.map((m) => [m.id, m]));

  const orderItems = requested
    .filter((r) => byId.has(r.id))
    .map((r) => ({ menuItemId: r.id, qty: r.qty, price: byId.get(r.id)!.price }));
  if (orderItems.length === 0) return { ok: false, message: "Those items are no longer available." };

  const total = orderItems.reduce((s, i) => s + i.price * i.qty, 0);
  const summary = orderItems.map((i) => `${i.qty}× ${byId.get(i.menuItemId)!.name}`).join(", ");
  const totalQty = orderItems.reduce((s, i) => s + i.qty, 0);
  const description = summary.length > 80 ? `Restaurant — ${totalQty} items` : `Restaurant: ${summary}`;

  await prisma.order.create({
    data: { invoiceId, status: "open", total, items: { create: orderItems } },
  });
  await prisma.invoiceItem.create({
    data: { invoiceId, source: "restaurant", description, amount: total },
  });
  // Charging reopens a settled invoice.
  if (invoice.status === "settled") {
    await prisma.invoice.update({ where: { id: invoiceId }, data: { status: "open" } });
  }

  revalidatePath("/restaurant");
  revalidatePath("/billing");
  revalidatePath(`/billing/${invoiceId}`);
  revalidatePath("/");
  return { ok: true, message: `Order charged to ${invoice.guest.name} — ${naira(total)}.` };
}

export async function markOrderServed(_prev: OrderState, formData: FormData): Promise<OrderState> {
  const id = String(formData.get("orderId") ?? "").trim();
  if (!id) return { ok: false, message: "Missing order." };

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) return { ok: false, message: "Order not found." };
  if (order.status === "served") return { ok: false, message: "Already served." };

  await prisma.order.update({ where: { id }, data: { status: "served" } });
  revalidatePath("/restaurant");
  return { ok: true, message: "Order marked served." };
}
