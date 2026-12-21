import { getLocale, getTranslations } from "next-intl/server";
import { setLocaleAction } from "@/actions/locale";
import { type AppLocale, locales } from "@/i18n/config";
import { cn } from "@/lib/utils";

const LABEL_KEYS: Record<AppLocale, "english" | "bangla"> = {
  en: "english",
  bn: "bangla",
};

/**
 * EN / বাংলা segmented arcade toggle shown in the header on every page.
 * Works without client JS (progressive enhancement via Server Actions);
 * `setLocaleAction` writes the NEXT_LOCALE cookie and re-renders the app.
 */
export async function LanguageToggle() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("Common")]);

  return (
    <div
      role="group"
      aria-label={t("languageLabel")}
      className="rbx-track inline-flex shrink-0 items-center rounded-xl p-0.5"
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
                "rounded-lg px-2.5 py-1 text-xs font-black transition",
                active
                  ? "bg-gradient-to-b from-[#28C2FF] to-[#0090F0] text-white shadow-[0_2px_0_#0062B0]"
                  : "text-[#47648A] hover:text-[#0F274A]",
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
