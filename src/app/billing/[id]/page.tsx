import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { naira } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { invoiceStatusMeta, invoiceTotals } from "@/lib/invoice";
import { getUsableProviders } from "@/lib/settings";
import { RecordPaymentForm } from "./record-payment-form";
import { AddChargeForm } from "./add-charge-form";
import { PayOnline } from "./pay-online";
import { PayResultToast } from "./pay-result-toast";

const METHOD_LABEL: Record<string, string> = {
  cash: "Cash",
  card: "Card",
  transfer: "Transfer",
  paystack: "Paystack",
  flutterwave: "Flutterwave",
};

export default function InvoiceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pay?: string }>;
}) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <InvoiceDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function InvoiceDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pay?: string }>;
}) {
  await connection();
  const { id } = await params;
  const { pay } = await searchParams;
  const usableProviders = await getUsableProviders();

  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      guest: true,
      items: { orderBy: { createdAt: "asc" } },
      payments: { orderBy: { paidAt: "asc" } },
      reservation: { include: { room: true } },
    },
  });
  if (!invoice) notFound();

  const { charges, paid, balance } = invoiceTotals(invoice.items, invoice.payments);
  const meta = invoiceStatusMeta(invoice.status);

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <PayResultToast status={pay} />
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href="/billing" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            ← Billing
          </Link>
          <h1 className="mt-1 truncate text-2xl font-bold tracking-tight">{invoice.guest.name}</h1>
          <p className="text-sm text-muted-foreground">
            {invoice.reservation?.room ? `Room ${invoice.reservation.room.number}` : "No room"}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <Badge tone={meta.tone}>{meta.label}</Badge>
          <Link
            href={`/billing/${invoice.id}/invoice`}
            className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            Invoice
          </Link>
        </div>
      </header>

      <StatCard
        tone={balance > 0 ? "red" : "green"}
        label="Balance due"
        value={balance > 0 ? naira(balance) : "Paid in full"}
        sub={`${naira(paid)} paid of ${naira(charges)}`}
      />

      {balance > 0 ? (
        <>
          <RecordPaymentForm invoiceId={invoice.id} balance={balance} />
          <PayOnline invoiceId={invoice.id} providers={usableProviders} />
        </>
      ) : (
        <Card className="py-6 text-center text-sm text-muted-foreground">
          This invoice is fully paid.
        </Card>
      )}

      <Card>
        <h2 className="mb-3 font-semibold">Charges</h2>
        <ul className="divide-y divide-border">
          {invoice.items.map((it) => (
            <li key={it.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{it.description}</p>
                <p className="text-xs capitalize text-muted-foreground">{it.source}</p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums">
                {naira(it.amount + it.tax)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-sm font-semibold">
          <span>Total charges</span>
          <span className="tabular-nums">{naira(charges)}</span>
        </div>
      </Card>

      <AddChargeForm invoiceId={invoice.id} />


      <Card>
        <h2 className="mb-3 font-semibold">Payments</h2>
        {invoice.payments.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">No payments yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {invoice.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{METHOD_LABEL[p.method] ?? p.method}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.paidAt.toLocaleDateString("en-NG", { day: "numeric", month: "short" })}
                    {p.reference ? ` · ${p.reference}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-emerald-700">
                  {naira(p.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
      <div className="h-40 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
