import { prisma } from "./db";

// Placeholder for auth (added in a later phase): the acting staff member is
// simply the first user on record. Used to attribute payments and shifts.
export async function getActingUserId(): Promise<string | null> {
  const user = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  return user?.id ?? null;
}
