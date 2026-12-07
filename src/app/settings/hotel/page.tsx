import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { getHotelProfile } from "@/lib/settings";
import { Card } from "@/components/ui/card";
import { HotelForm } from "./hotel-form";

export default function HotelSettingsPage() {
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Hotel profile</h1>
        <Link href="/settings" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          Back
        </Link>
      </header>
      <Suspense fallback={<Card className="h-80 animate-pulse bg-muted" />}>
        <Loader />
      </Suspense>
    </div>
  );
}

async function Loader() {
  await connection();
  const profile = await getHotelProfile();
  return <HotelForm profile={profile} />;
}
