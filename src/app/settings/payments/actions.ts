"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { PROVIDER_LABEL } from "@/lib/settings";

export type SettingsState = { ok: boolean; message: string } | null;

const schema = z.object({
  provider: z.enum(["paystack", "flutterwave"]),
  enabled: z.enum(["true", "false"]),
});

export async function setPaymentToggle(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Invalid request." };

  const key = `pay.${parsed.data.provider}.enabled`;
  await prisma.setting.upsert({
    where: { key },
    create: { key, value: parsed.data.enabled },
    update: { value: parsed.data.enabled },
  });

  revalidatePath("/settings/payments");
  return {
    ok: true,
    message: `${PROVIDER_LABEL[parsed.data.provider]} ${parsed.data.enabled === "true" ? "enabled" : "disabled"}.`,
  };
}
