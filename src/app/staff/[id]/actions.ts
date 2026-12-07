"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { getCurrentUser } from "@/lib/current-user";
import { canUse } from "@/lib/permissions";
import { ROLES, roleLabel } from "@/lib/roles";
import { logActivity } from "@/lib/activity";

export type StaffActionState = { ok: boolean; message: string } | null;

async function requireManager(): Promise<{ id: string } | { ok: false; message: string }> {
  const me = await getCurrentUser();
  if (!me || !canUse(me.role, "admin")) return { ok: false, message: "Not authorized." };
  return { id: me.id };
}

async function activeManagerCount(): Promise<number> {
  return prisma.user.count({ where: { role: "manager", active: true } });
}

const editSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Name is required."),
  role: z.enum(ROLES),
});

export async function updateStaff(_prev: StaffActionState, formData: FormData): Promise<StaffActionState> {
  const me = await requireManager();
  if (!("id" in me)) return me;

  const parsed = editSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const { id, name, role } = parsed.data;

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return { ok: false, message: "Staff member not found." };

  // You can't change your own role — avoids locking yourself out by accident.
  if (id === me.id && role !== target.role) {
    return { ok: false, message: "You can't change your own role." };
  }
  // Never demote the last active manager.
  if (target.role === "manager" && role !== "manager" && target.active) {
    if ((await activeManagerCount()) <= 1) {
      return { ok: false, message: "This is the only active manager — promote someone else first." };
    }
  }

  await prisma.user.update({ where: { id }, data: { name, role } });
  await logActivity({
    action: "staff.update",
    summary:
      role !== target.role
        ? `Updated ${name} · role → ${roleLabel(role)}`
        : `Updated ${name}'s details`,
    entity: "staff",
    entityId: id,
  });
  redirect(`/staff?updated=${encodeURIComponent(name)}`);
}

const activeSchema = z.object({
  id: z.string().min(1),
  active: z.enum(["true", "false"]),
});

export async function setActive(_prev: StaffActionState, formData: FormData): Promise<StaffActionState> {
  const me = await requireManager();
  if (!("id" in me)) return me;

  const parsed = activeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Invalid request." };
  const { id } = parsed.data;
  const active = parsed.data.active === "true";

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return { ok: false, message: "Staff member not found." };

  if (id === me.id) return { ok: false, message: "You can't change your own status." };
  if (!active && target.role === "manager" && target.active && (await activeManagerCount()) <= 1) {
    return { ok: false, message: "This is the only active manager — promote someone else first." };
  }

  await prisma.user.update({ where: { id }, data: { active } });
  await logActivity({
    action: active ? "staff.activate" : "staff.deactivate",
    summary: `${active ? "Reactivated" : "Deactivated"} ${target.name}`,
    entity: "staff",
    entityId: id,
  });
  redirect(`/staff?updated=${encodeURIComponent(target.name)}`);
}

const passwordSchema = z.object({
  id: z.string().min(1),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export async function resetPassword(_prev: StaffActionState, formData: FormData): Promise<StaffActionState> {
  const me = await requireManager();
  if (!("id" in me)) return me;

  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const { id, password } = parsed.data;

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return { ok: false, message: "Staff member not found." };

  await prisma.user.update({ where: { id }, data: { password: await hashPassword(password) } });
  await logActivity({
    action: "staff.reset_password",
    summary: `Reset ${target.name}'s password`,
    entity: "staff",
    entityId: id,
  });
  return { ok: true, message: "Password reset." };
}
