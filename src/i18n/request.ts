import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import bnMessages from "@/messages/bn.json";
import enMessages from "@/messages/en.json";
import { type AppLocale, defaultLocale, isAppLocale, LOCALE_COOKIE } from "./config";

// Typing as Record<AppLocale, typeof enMessages> makes TypeScript fail if the
// Bengali file is missing keys or has extra ones (BN/EN parity guard).
const MESSAGES: Record<AppLocale, typeof enMessages> = {
  en: enMessages,
  bn: bnMessages,
};

/** Picks `bn` or `en` from an Accept-Language header, honoring q-values. */
function detectFromAcceptLanguage(header: string | null): AppLocale | undefined {
  if (!header) return undefined;

  const ranked = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const qParam = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const q = qParam ? Number(qParam.slice(2)) : 1;
      return { tag: tag.trim().toLowerCase(), q: Number.isFinite(q) ? q : 0 };
    })
    .filter(({ tag, q }) => tag.length > 0 && q > 0)
    .sort((a, b) => b.q - a.q);

  for (const { tag } of ranked) {
    if (tag === "bn" || tag.startsWith("bn-")) return "bn";
    if (tag === "en" || tag.startsWith("en-")) return "en";
  }
  return undefined;
}

/**
 * Cookie-based locale (no locale prefix in URLs → clean URLs).
 * Priority: NEXT_LOCALE cookie → browser Accept-Language → English.
 */
export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(LOCALE_COOKIE)?.value;

  let locale: AppLocale;
  if (isAppLocale(cookieLocale)) {
    locale = cookieLocale;
  } else {
    const headerStore = await headers();
    locale = detectFromAcceptLanguage(headerStore.get("accept-language")) ?? defaultLocale;
  }

  return {
    locale,
    messages: MESSAGES[locale],
  };
});
