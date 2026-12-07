"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { roleLabel } from "@/lib/roles";
import { canUse, type Section } from "@/lib/permissions";
import { logout } from "@/app/login/actions";

type Item = {
  href: string;
  label: string;
  section: Section;
  icon: (p: { className?: string }) => React.ReactNode;
};

type ShellUser = { name: string; email: string; role: string } | null;

const NAV: Item[] = [
  { href: "/", label: "Today", section: "today", icon: IconHome },
  { href: "/front-desk", label: "Front desk", section: "front-desk", icon: IconDesk },
  { href: "/rooms", label: "Rooms", section: "rooms", icon: IconBed },
  { href: "/restaurant", label: "Restaurant", section: "restaurant", icon: IconFork },
  { href: "/billing", label: "Billing", section: "billing", icon: IconReceipt },
  { href: "/reports", label: "Reports", section: "admin", icon: IconChart },
  { href: "/staff", label: "Staff", section: "admin", icon: IconUsers },
  { href: "/activity", label: "Activity", section: "admin", icon: IconActivity },
  { href: "/settings", label: "Settings", section: "admin", icon: IconSettings },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

function initial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "?";
}

export function AppShell({
  children,
  user,
  hotelName = "Hotel",
}: {
  children: React.ReactNode;
  user: ShellUser;
  hotelName?: string;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  // Close the mobile "More" sheet whenever the route changes.
  useEffect(() => setMoreOpen(false), [pathname]);

  // The login page renders on its own, outside the app chrome.
  if (pathname === "/login") {
    return <main className="flex min-h-dvh items-center justify-center p-4">{children}</main>;
  }

  // Only show the sections this role may use.
  const nav = user ? NAV.filter((item) => canUse(user.role, item.section)) : NAV;

  // On mobile the bottom bar holds a few primary tabs; once a role has more
  // than will fit comfortably, the overflow moves behind a "More" sheet.
  const PRIMARY_MAX = 5;
  const showMore = nav.length > PRIMARY_MAX;
  const primary = showMore ? nav.slice(0, 4) : nav;
  const overflow = showMore ? nav.slice(4) : [];
  const bottomCols = primary.length + (showMore ? 1 : 0);
  const moreActive = overflow.some((item) => isActive(pathname, item.href));

  return (
    <div className="min-h-dvh md:pl-60 print:!pl-0">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-surface md:flex print:!hidden">
        <div className="flex h-14 items-center gap-2 px-5 text-brand-700">
          <IconHome className="h-5 w-5 shrink-0" />
          <span className="truncate text-base font-bold tracking-tight">{hotelName}</span>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-2">
          {nav.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-brand-50 text-brand-700"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <item.icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        {user && (
          <div className="border-t border-border p-3">
            <div className="flex items-center gap-3 rounded-lg px-2 py-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
                {initial(user.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
                <p className="truncate text-xs text-muted-foreground">{roleLabel(user.role)}</p>
              </div>
            </div>
            <form action={logout}>
              <button
                type="submit"
                className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <IconLogout className="h-5 w-5" />
                Sign out
              </button>
            </form>
          </div>
        )}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-surface/90 px-4 backdrop-blur md:hidden print:!hidden">
        <IconHome className="h-5 w-5 shrink-0 text-brand-700" />
        <span className="truncate text-base font-bold tracking-tight">{hotelName}</span>
        {user && (
          <form action={logout} className="ml-auto">
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground"
              aria-label="Sign out"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
                {initial(user.name)}
              </span>
              <IconLogout className="h-4 w-4" />
            </button>
          </form>
        )}
      </header>

      {/* Content */}
      <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-5 md:px-8 md:pb-10 print:!p-0">{children}</main>

      {/* Mobile bottom tab bar — hidden when the role has a single section. */}
      {nav.length > 1 && (
        <nav
          className="fixed inset-x-0 bottom-0 z-30 grid border-t border-border bg-surface/95 backdrop-blur md:hidden print:!hidden"
          style={{ gridTemplateColumns: `repeat(${bottomCols}, minmax(0, 1fr))` }}
        >
          {primary.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  active ? "text-brand-700" : "text-muted-foreground",
                )}
              >
                <item.icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
          {showMore && (
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              className={cn(
                "flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium",
                moreActive || moreOpen ? "text-brand-700" : "text-muted-foreground",
              )}
            >
              <IconMore className="h-5 w-5" />
              More
            </button>
          )}
        </nav>
      )}

      {/* Mobile "More" sheet — the overflow nav links, plus sign-out. */}
      {showMore && moreOpen && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="More">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-slate-900/40"
          />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-border bg-surface p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] shadow-lg">
            <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-border" />
            {user && (
              <div className="flex items-center gap-3 rounded-lg px-2 py-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
                  {initial(user.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{roleLabel(user.role)}</p>
                </div>
              </div>
            )}
            <div className="grid grid-cols-3 gap-2 py-1">
              {overflow.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-medium",
                      active
                        ? "border-brand-200 bg-brand-50 text-brand-700"
                        : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <item.icon className="h-5 w-5" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
            {user && (
              <form action={logout} className="mt-1">
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-border px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <IconLogout className="h-4 w-4" />
                  Sign out
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* --- icons (inline, no dependency) --- */
function IconHome({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" />
    </svg>
  );
}
function IconDesk({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 21V8l9-5 9 5v13" /><path d="M3 13h18" /><path d="M9 21v-5h6v5" />
    </svg>
  );
}
function IconBed({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 7v13" /><path d="M3 14h18v6" /><path d="M21 14v-2a3 3 0 0 0-3-3H9v5" /><circle cx="6.5" cy="11.5" r="1.5" />
    </svg>
  );
}
function IconFork({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3v7a2 2 0 0 0 4 0V3" /><path d="M8 10v11" /><path d="M16 3c-1.7 0-3 2-3 5s1.3 4 3 4 3-1 3-4-1.3-5-3-5Z" /><path d="M16 12v9" />
    </svg>
  );
}
function IconReceipt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 3v18l2-1.3 2 1.3 2-1.3 2 1.3 2-1.3 2 1.3V3l-2 1.3L14 3l-2 1.3L10 3 8 4.3 6 3Z" /><path d="M9 8h6" /><path d="M9 12h6" />
    </svg>
  );
}
function IconLogout({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" />
    </svg>
  );
}
function IconUsers({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13A4 4 0 0 1 16 11" />
    </svg>
  );
}
function IconMore({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" />
    </svg>
  );
}
function IconChart({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3v18h18" /><rect x="7" y="12" width="3" height="6" /><rect x="12" y="8" width="3" height="10" /><rect x="17" y="4" width="3" height="14" />
    </svg>
  );
}
function IconActivity({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
  );
}
function IconSettings({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  );
}
