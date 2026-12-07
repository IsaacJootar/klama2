import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { Toaster } from "sonner";
import { AppShell } from "@/components/app-shell";
import { getCurrentUser } from "@/lib/current-user";
import { getHotelProfile } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Hotel",
  description: "Hotel management — front desk, rooms, restaurant and billing",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <Suspense fallback={null}>
          <Shell>{children}</Shell>
        </Suspense>
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const [user, hotel] = await Promise.all([getCurrentUser(), getHotelProfile()]);
  return (
    <AppShell user={user} hotelName={hotel.name}>
      {children}
    </AppShell>
  );
}
