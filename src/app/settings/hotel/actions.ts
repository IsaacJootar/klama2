"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/current-user";
import { canUse } from "@/lib/permissions";
import { setHotelProfile } from "@/lib/settings";

export type HotelSettingsState = { ok: boolean; message: string } | null;

const schema = z.object({
  name: z.string().trim().min(1, "Hotel name is required."),
  address: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.string().trim().optional(),
});

export async function saveHotelProfile(
  _prev: HotelSettingsState,
  formData: FormData,
): Promise<HotelSettingsState> {
  const me = await getCurrentUser();
  if (!me || !canUse(me.role, "admin")) return { ok: false, message: "Not authorized." };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }

  await setHotelProfile({
    name: parsed.data.name,
    address: parsed.data.address ?? "",
    phone: parsed.data.phone ?? "",
    email: parsed.data.email ?? "",
  });

  // The hotel name shows in the app header (root layout), so refresh it app-wide.
  revalidatePath("/", "layout");
  return { ok: true, message: "Hotel details saved." };
}
