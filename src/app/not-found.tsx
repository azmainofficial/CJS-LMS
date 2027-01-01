import Link from "next/link";
import { Compass, Home } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SurfaceCard, tactileButtonClasses } from "@/components/fieldbook";

export default async function NotFound() {
  const t = await getTranslations("NotFound");

  return (
    <div className="cj-canvas flex flex-1 items-center justify-center px-4 py-16">
      <SurfaceCard
        as="section"
        tone="fieldbook"
        padding="lg"
        className="w-full max-w-md text-center"
      >
        <div className="flex justify-center">
          <span
            aria-hidden
            className="flex size-16 items-center justify-center rounded-2xl border-2 border-[var(--brand-teal)]/35 bg-[#E6F7F4] text-[var(--brand-teal)]"
          >
            <Compass className="size-8" />
          </span>
        </div>

        <h1 className="font-display mt-4 text-2xl font-bold tracking-tight text-[var(--ink-primary)] text-balance">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed font-medium text-[var(--ink-secondary)]">
          {t("description")}
        </p>

        <div className="mt-6 flex justify-center">
          <Link
            href="/sign-in"
            className={tactileButtonClasses({ variant: "teal", size: "lg" })}
          >
            <Home aria-hidden className="size-4" />
            <span>{t("backToSignIn")}</span>
          </Link>
        </div>
      </SurfaceCard>
    </div>
  );
}
