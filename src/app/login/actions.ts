"use server";

import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { createToken, COOKIE_NAME, SESSION_DAYS } from "@/lib/auth-shared";
import { canAccessPath, homePathFor } from "@/lib/permissions";

export type LoginState = { ok: false; message: string } | null;

const schema = z.object({
  email: z.string().trim().min(1, "Email is required."),
  password: z.string().min(1, "Password is required."),
  next: z.string().optional(),
});

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const { email, password, next } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  // Verify even when the user is missing is unnecessary here; a generic message
  // avoids revealing which part was wrong.
  if (!user || !(await verifyPassword(password, user.password))) {
    return { ok: false, message: "Wrong email or password." };
  }
  if (!user.active) {
    return { ok: false, message: "This account is inactive. Contact your manager." };
  }

  const token = await createToken(user.id, user.role);
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
    secure: process.env.NODE_ENV === "production",
  });

  // Follow `next` only when it is a local path this role may actually open;
  // otherwise send them to their own home section.
  const wantsNext = !!next && next.startsWith("/") && !next.startsWith("//");
  const dest =
    wantsNext && canAccessPath(user.role, next!) ? next! : homePathFor(user.role);
  redirect(dest);
}

export async function logout() {
  (await cookies()).delete(COOKIE_NAME);
  redirect("/login");
}
