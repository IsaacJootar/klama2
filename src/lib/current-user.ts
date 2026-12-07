import { cookies } from "next/headers";
import { connection } from "next/server";
import { prisma } from "./db";
import { COOKIE_NAME, verifyToken } from "./auth-shared";

export type CurrentUser = { id: string; name: string; email: string; role: string };

// The signed-in staff member, from the verified session cookie, or null.
export async function getCurrentUser(): Promise<CurrentUser | null> {
  // Resolving the user is request-time work: it reads the cookie and checks the
  // token's expiry with Date.now(). connection() marks it so, so a parent render
  // (e.g. the layout) isn't flagged for reading the clock while prerendering.
  await connection();
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  const session = await verifyToken(token);
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, role: true, active: true },
  });
  // A deactivated (or deleted) account has no current user.
  if (!user || !user.active) return null;
  const { active: _active, ...current } = user;
  return current;
}

// The acting staff member's id, used to attribute payments and shifts.
// Falls back to the first user on record if there is no session (e.g. before
// sign-in is enforced).
export async function getActingUserId(): Promise<string | null> {
  const user = await getCurrentUser();
  if (user) return user.id;
  const first = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  return first?.id ?? null;
}
