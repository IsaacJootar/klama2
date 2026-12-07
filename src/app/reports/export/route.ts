import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { canUse } from "@/lib/permissions";
import { methodLabel } from "@/lib/payment";

function parseYmd(s: string | null): Date | null {
  if (!s) return null;
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function startOfMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function csvCell(v: string): string {
  return `"${v.replace(/"/g, '""')}"`;
}

function ymd(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

// CSV export of payments or expenses over a date range. Manager-only.
export async function GET(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me || !canUse(me.role, "admin")) {
    return new Response("Forbidden", { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const type = sp.get("type") === "expenses" ? "expenses" : "payments";

  const start = parseYmd(sp.get("from")) ?? startOfMonth();
  start.setHours(0, 0, 0, 0);
  const endInput = parseYmd(sp.get("to")) ?? new Date();
  const end = new Date(endInput);
  end.setHours(23, 59, 59, 999);

  let header: string[];
  let rows: string[][];

  if (type === "payments") {
    const payments = await prisma.payment.findMany({
      where: { paidAt: { gte: start, lte: end } },
      orderBy: { paidAt: "asc" },
      include: { invoice: { include: { guest: true } }, user: { select: { name: true } } },
    });
    header = ["Date", "Guest", "Method", "Amount", "Reference", "Recorded by"];
    rows = payments.map((p) => [
      p.paidAt.toISOString().slice(0, 10),
      p.invoice?.guest?.name ?? "",
      methodLabel(p.method),
      String(p.amount),
      p.reference ?? "",
      p.user?.name ?? "",
    ]);
  } else {
    const expenses = await prisma.expense.findMany({
      where: { spentAt: { gte: start, lte: end } },
      orderBy: { spentAt: "asc" },
    });
    header = ["Date", "Category", "Description", "Vendor", "Amount"];
    rows = expenses.map((e) => [
      e.spentAt.toISOString().slice(0, 10),
      e.category,
      e.description ?? "",
      e.vendor ?? "",
      String(e.amount),
    ]);
  }

  const csv = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  const filename = `${type}-${ymd(start)}-to-${ymd(endInput)}.csv`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
