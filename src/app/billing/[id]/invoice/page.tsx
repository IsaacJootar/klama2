import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { naira } from "@/lib/utils";
import { invoiceTotals } from "@/lib/invoice";
import { getHotelProfile } from "@/lib/settings";
import { fmtDate, nightsBetween } from "@/lib/reservation";
import { methodLabel } from "@/lib/payment";
import { PrintButton } from "./print-button";

export default function InvoiceDocPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto my-8 h-96 max-w-3xl animate-pulse rounded-xl bg-muted" />}>
      <InvoiceDoc params={params} />
    </Suspense>
  );
}

async function InvoiceDoc({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  const [hotel, invoice] = await Promise.all([
    getHotelProfile(),
    prisma.invoice.findUnique({
      where: { id },
      include: {
        guest: true,
        items: { orderBy: { createdAt: "asc" } },
        payments: { orderBy: { paidAt: "asc" } },
        reservation: { include: { room: true, rooms: { include: { room: true } } } },
      },
    }),
  ]);
  if (!invoice) notFound();

  const { charges, paid, balance } = invoiceTotals(invoice.items, invoice.payments);
  const res = invoice.reservation;
  const rooms = res ? (res.rooms.length ? res.rooms.map((r) => r.room.number) : res.room ? [res.room.number] : []) : [];
  const invoiceNo = res?.reference ?? invoice.id.slice(-8).toUpperCase();

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 print:p-0">
      {/* Controls — not printed */}
      <div className="mb-5 flex items-center justify-between gap-3 print:hidden">
        <Link
          href={`/billing/${invoice.id}`}
          className="text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          ← Back to folio
        </Link>
        <PrintButton />
      </div>

      {/* The invoice document */}
      <article className="rounded-xl border border-border bg-white p-6 text-slate-900 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight">{hotel.name}</h1>
            <div className="mt-1 space-y-0.5 text-xs text-slate-500">
              {hotel.address && <p>{hotel.address}</p>}
              {(hotel.phone || hotel.email) && (
                <p>{[hotel.phone, hotel.email].filter(Boolean).join(" · ")}</p>
              )}
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">Invoice</p>
            <p className="font-mono text-sm font-semibold">#{invoiceNo}</p>
            <p className="mt-1 text-xs text-slate-500">
              {invoice.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" })}
            </p>
          </div>
        </header>

        <section className="grid grid-cols-1 gap-4 py-5 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Billed to</p>
            <p className="mt-1 font-semibold">{invoice.guest.name}</p>
            {invoice.guest.phone && <p className="text-sm text-slate-600">{invoice.guest.phone}</p>}
            {invoice.guest.email && <p className="text-sm text-slate-600">{invoice.guest.email}</p>}
          </div>
          {res && (
            <div className="sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Stay</p>
              {rooms.length > 0 && (
                <p className="mt-1 text-sm">
                  {rooms.length === 1 ? "Room" : "Rooms"} {rooms.join(", ")}
                </p>
              )}
              <p className="text-sm text-slate-600">
                {fmtDate(res.checkIn)} → {fmtDate(res.checkOut)} · {nightsBetween(res.checkIn, res.checkOut)} night
                {nightsBetween(res.checkIn, res.checkOut) === 1 ? "" : "s"}
              </p>
            </div>
          )}
        </section>

        {/* Line items */}
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
              <th className="py-2 font-semibold">Description</th>
              <th className="py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((it) => (
              <tr key={it.id} className="border-b border-slate-100">
                <td className="py-2.5 pr-3">{it.description}</td>
                <td className="py-2.5 text-right tabular-nums">{naira(it.amount + it.tax)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="mt-4 flex justify-end">
          <dl className="w-full max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Total charges</dt>
              <dd className="tabular-nums">{naira(charges)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Paid</dt>
              <dd className="tabular-nums">−{naira(paid)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-300 pt-1.5 text-base font-bold">
              <dt>Balance due</dt>
              <dd className="tabular-nums">{naira(Math.max(0, balance))}</dd>
            </div>
          </dl>
        </div>

        {/* Payments */}
        {invoice.payments.length > 0 && (
          <section className="mt-6 border-t border-slate-200 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Payments received</p>
            <ul className="mt-2 space-y-1 text-sm">
              {invoice.payments.map((p) => (
                <li key={p.id} className="flex justify-between text-slate-600">
                  <span>
                    {p.paidAt.toLocaleDateString("en-NG", { day: "numeric", month: "short" })} · {methodLabel(p.method)}
                    {p.reference ? ` · ${p.reference}` : ""}
                  </span>
                  <span className="tabular-nums">{naira(p.amount)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="mt-8 border-t border-slate-200 pt-4 text-center text-xs text-slate-400">
          Thank you for staying with {hotel.name}.
        </footer>
      </article>
    </div>
  );
}
