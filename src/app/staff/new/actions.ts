"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { getCurrentUser } from "@/lib/current-user";
import { canUse } from "@/lib/permissions";
import { ROLES, roleLabel } from "@/lib/roles";
import { logActivity } from "@/lib/activity";

export type NewStaffState = { ok: false; message: string } | null;

const schema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  email: z.string().trim().email("Enter a valid email."),
  role: z.enum(ROLES),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export async function createStaff(_prev: NewStaffState, formData: FormData): Promise<NewStaffState> {
  // Only managers may create staff — authorize in the action, not just the proxy.
  const me = await getCurrentUser();
  if (!me || !canUse(me.role, "admin")) return { ok: false, message: "Not authorized." };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const { name, role, password } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { ok: false, message: "That email is already in use." };

  const created = await prisma.user.create({
    data: { name, email, role, password: await hashPassword(password) },
  });

  await logActivity({
    action: "staff.create",
    summary: `Added ${name} as ${roleLabel(role)}`,
    entity: "staff",
    entityId: created.id,
  });

  redirect(`/staff?created=${encodeURIComponent(name)}`);
}
