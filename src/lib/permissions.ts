import type { Role } from "./roles";

// The app is divided into sections, each gated by role. A section groups one or
// more routes (e.g. "billing" covers /billing and the folio pages under it).
export type Section =
  | "today"
  | "front-desk"
  | "rooms"
  | "restaurant"
  | "billing"
  | "admin"; // configuration: payment settings, room/rate setup

// Which sections each role may use. Manager has everything; the others are
// scoped to the work they actually do.
const ROLE_SECTIONS: Record<Role, Section[]> = {
  manager: ["today", "front-desk", "rooms", "restaurant", "billing", "admin"],
  receptionist: ["today", "front-desk", "rooms", "restaurant", "billing"],
  housekeeping: ["rooms"],
  kitchen: ["restaurant"],
};

export function sectionsFor(role: string): Section[] {
  return ROLE_SECTIONS[role as Role] ?? [];
}

export function canUse(role: string, section: Section): boolean {
  return sectionsFor(role).includes(section);
}

// Map a path to the section that gates it. Check more specific prefixes first
// (e.g. /rooms/manage is admin, not rooms). Returns null for paths with no
// section gate (sign-in is still required for those — that's the proxy's job).
export function sectionForPath(pathname: string): Section | null {
  if (pathname === "/") return "today";
  if (pathname.startsWith("/settings")) return "admin";
  if (pathname.startsWith("/staff")) return "admin";
  if (pathname.startsWith("/reports")) return "admin";
  if (pathname.startsWith("/activity")) return "admin";
  if (pathname.startsWith("/rooms/manage")) return "admin";
  if (pathname.startsWith("/front-desk")) return "front-desk";
  if (pathname.startsWith("/guests")) return "front-desk";
  if (pathname.startsWith("/rooms")) return "rooms";
  if (pathname.startsWith("/restaurant")) return "restaurant";
  if (pathname.startsWith("/billing")) return "billing";
  if (pathname.startsWith("/expenses")) return "billing";
  return null;
}

export function canAccessPath(role: string, pathname: string): boolean {
  const section = sectionForPath(pathname);
  if (section === null) return true; // not section-gated
  return canUse(role, section);
}

// Where a role lands after signing in, and where it is sent if it opens a page
// it may not use. Falls back through the sections in priority order.
export function homePathFor(role: string): string {
  if (canUse(role, "today")) return "/";
  if (canUse(role, "rooms")) return "/rooms";
  if (canUse(role, "restaurant")) return "/restaurant";
  if (canUse(role, "billing")) return "/billing";
  return "/login";
}
