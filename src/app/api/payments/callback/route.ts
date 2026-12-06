import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPayment } from "@/lib/payments";
import { invoiceTotals } from "@/lib/invoice";
import { PAYMENT_PROVIDERS, type PaymentProvider } from "@/lib/settings";

// Gateways redirect the guest here after the hosted checkout. We verify the
// transaction server-to-server, then record the payment on the invoice.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const base = process.env.APP_URL || req.nextUrl.origin;
  const provider = sp.get("provider");

  if (!provider || !PAYMENT_PROVIDERS.includes(provider as PaymentProvider)) {
    return NextResponse.redirect(`${base}/billing`);
  }

  // Paystack returns ?reference=&trxref=; Flutterwave returns ?tx_ref=&transaction_id=&status=
  const reference = sp.get("reference") ?? sp.get("trxref") ?? sp.get("tx_ref") ?? undefined;
  const transactionId = sp.get("transaction_id") ?? undefined;

  const result = await verifyPayment(provider as PaymentProvider, { reference, transactionId });

  const refForInvoice = result.ok ? result.reference : (reference ?? "");
  const invoiceId = refForInvoice.split("--")[0];
  const fail = () =>
    NextResponse.redirect(`${base}/billing/${invoiceId || ""}${invoiceId ? "?pay=failed" : ""}`);

  if (!result.ok || !result.success || !invoiceId) return fail();

  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { items: true, payments: true },
  });
  if (!invoice) return fail();

  // Idempotent: a gateway may hit the callback more than once.
  const existing = await prisma.payment.findFirst({ where: { reference: result.reference } });
  if (!existing) {
    await prisma.payment.create({
      data: { invoiceId, amount: result.amount, method: provider, reference: result.reference },
    });
    const { charges, paid } = invoiceTotals(invoice.items, invoice.payments);
    if (invoice.status === "open" && paid + result.amount >= charges) {
      await prisma.invoice.update({ where: { id: invoiceId }, data: { status: "settled" } });
    }
  }

  return NextResponse.redirect(`${base}/billing/${invoiceId}?pay=success`);
}
