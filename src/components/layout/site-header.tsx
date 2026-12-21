import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/layout/language-toggle";
import { SiteHeaderGate } from "@/components/layout/site-header-gate";

export async function SiteHeader() {
  const t = await getTranslations("Common");

  return (
    <SiteHeaderGate>
      <header className="rbx-topbar sticky top-0 z-40 w-full">
        <div
          aria-hidden
          className="h-1 w-full bg-gradient-to-r from-[#00C476] via-[#00A2FF] via-60% to-[#8B3DFF]"
        />
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5 rounded-2xl px-1.5 py-1 transition-transform hover:scale-[1.03]"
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
