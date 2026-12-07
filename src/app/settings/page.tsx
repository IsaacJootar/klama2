import Link from "next/link";
import { Card } from "@/components/ui/card";

const SECTIONS = [
  { href: "/settings/hotel", title: "Hotel profile", sub: "Name, address and contact details" },
  { href: "/settings/payments", title: "Payments", sub: "Online gateways (Paystack, Flutterwave)" },
];

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Configure the hotel</p>
      </header>
      <div className="space-y-2.5">
        {SECTIONS.map((s) => (
          <Link key={s.href} href={s.href} className="block">
            <Card className="flex items-center justify-between gap-3 transition-colors hover:border-brand-300">
              <div className="min-w-0">
                <p className="font-semibold">{s.title}</p>
                <p className="truncate text-sm text-muted-foreground">{s.sub}</p>
              </div>
              <span aria-hidden className="shrink-0 text-muted-foreground">→</span>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
