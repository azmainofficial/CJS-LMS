import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/layout/language-toggle";

export async function SiteHeader() {
  const t = await getTranslations("Common");

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2 font-bold tracking-tight"
        >
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary text-base text-primary-foreground shadow-xs"
          >
            🤖
          </span>
          <span className="truncate text-sm sm:text-base">{t("brand")}</span>
        </Link>
        <LanguageToggle />
      </div>
    </header>
  );
}
