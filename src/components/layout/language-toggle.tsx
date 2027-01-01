import { getLocale, getTranslations } from "next-intl/server";
import { setLocaleAction } from "@/actions/locale";
import { type AppLocale, locales } from "@/i18n/config";
import { cn } from "@/lib/utils";

const LABEL_KEYS: Record<AppLocale, "english" | "bangla"> = {
  en: "english",
  bn: "bangla",
};

/**
 * EN / বাংলা tactile segmented toggle shown in the header on public/auth pages.
 * Works without client JS (progressive enhancement via Server Actions);
 * `setLocaleAction` writes the NEXT_LOCALE cookie and re-renders the app.
 */
export async function LanguageToggle() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("Common")]);

  return (
    <div
      role="group"
      aria-label={t("languageLabel")}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-[12px] border-2 border-[var(--border-subtle)] bg-[var(--surface-recessed)] p-0.5"
    >
      {locales.map((item) => {
        const active = item === locale;
        return (
          <form key={item} action={setLocaleAction.bind(null, item)}>
            <button
              type="submit"
              lang={item}
              aria-pressed={active}
              className={cn(
                "cj-focus-ring inline-flex min-h-10 items-center justify-center rounded-[9px] px-3 py-1.5 text-xs font-extrabold transition-colors",
                active
                  ? "bg-[var(--brand-teal)] text-white shadow-[0_2px_0_var(--brand-teal-lip)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
              )}
            >
              {t(LABEL_KEYS[item])}
            </button>
          </form>
        );
      })}
    </div>
  );
}
