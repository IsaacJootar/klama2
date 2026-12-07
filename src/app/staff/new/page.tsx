import Link from "next/link";
import { NewStaffForm } from "./new-staff-form";

export default function NewStaffPage() {
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <header className="space-y-1">
        <Link href="/staff" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          ← Staff
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Add staff</h1>
      </header>
      <NewStaffForm />
    </div>
  );
}
