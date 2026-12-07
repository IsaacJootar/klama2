import Link from "next/link";
import { NewGuestForm } from "./new-guest-form";

export default function NewGuestPage() {
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <header className="space-y-1">
        <Link href="/guests" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          ← Guests
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">New guest</h1>
      </header>
      <NewGuestForm />
    </div>
  );
}
