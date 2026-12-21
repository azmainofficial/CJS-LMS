"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { isAppLocale, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from "@/i18n/config";

/**
 * Language toggle action. Persists the choice in a cookie and re-renders the
 * whole app in the chosen language (English `en` / Bengali `bn`).
 */
export async function setLocaleAction(locale: string): Promise<void> {
  if (!isAppLocale(locale)) return;

  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });

  revalidatePath("/", "layout");
}
