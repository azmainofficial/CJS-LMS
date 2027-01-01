import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/layout/language-toggle";
import { SiteHeaderGate } from "@/components/layout/site-header-gate";

export async function SiteHeader() {
  const t = await getTranslations("Common");

  return (
    <SiteHeaderGate>
      <header className="sticky top-0 z-40 w-full border-b-2 border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
        <div aria-hidden className="h-1 w-full bg-[var(--brand-teal)]" />
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4">
          <Link
            href="/"
            className="cj-focus-ring flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl px-1.5 py-1 transition-opacity hover:opacity-90"
            aria-label={t("brand")}
          >
            <Image
              src="/logo.png"
              alt={t("brand")}
              width={132}
              height={52}
              priority
              className="h-10 w-auto object-contain sm:h-11"
            />
          </Link>
          <LanguageToggle />
        </div>
      </header>
    </SiteHeaderGate>
  );
}
