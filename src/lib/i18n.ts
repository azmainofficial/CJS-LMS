import type { AppLocale } from "@/i18n/config";

/**
 * Locale-aware number/date formatting (D7): Bengali numerals in BN,
 * `en-GB` in EN. Dates default to the school timezone (Asia/Dhaka).
 */
function intlLocale(locale: AppLocale): string {
  return locale === "bn" ? "bn-BD" : "en-GB";
}

/** Picks the localized value from a bilingual DB pair (docs/08 §6.8). */
export function pick<T>(locale: AppLocale, text: { en: T; bn: T }): T {
  return text[locale];
}

export function formatNumber(value: number, locale: AppLocale): string {
  return new Intl.NumberFormat(intlLocale(locale)).format(value);
}

export function formatDate(
  date: Date | string,
  locale: AppLocale,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): string {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(intlLocale(locale), {
    ...options,
    timeZone: process.env.APP_TIMEZONE || "Asia/Dhaka",
  }).format(value);
}
