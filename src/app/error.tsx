"use client";

import Link from "next/link";
import { Bot, Home, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  SurfaceCard,
  TactileButton,
  tactileButtonClasses,
} from "@/components/fieldbook";

export default function GlobalError({
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset: () => void;
}) {
  const t = useTranslations("ErrorBoundary");

  function handleRetry() {
    if (retry) {
      retry();
      return;
    }
    reset();
  }

  return (
    <div className="cj-canvas flex flex-1 items-center justify-center px-4 py-12">
      <SurfaceCard
        as="section"
        tone="fieldbook"
        padding="lg"
        className="w-full max-w-md text-center"
      >
        <div className="flex justify-center">
          <span
            aria-hidden
            className="flex size-16 items-center justify-center rounded-2xl border-2 border-[#D99B00]/45 bg-[#FFF5D6] text-[var(--quest-gold-ink)]"
          >
            <Bot className="size-8" />
          </span>
        </div>

        <h1 className="font-display mt-4 text-2xl font-bold tracking-tight text-[var(--ink-primary)] text-balance">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed font-medium text-[var(--ink-secondary)]">
          {t("description")}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <TactileButton type="button" variant="emerald" onClick={handleRetry}>
            <RotateCcw aria-hidden className="size-4" />
            <span>{t("tryAgain")}</span>
          </TactileButton>
          <Link
            href="/"
            className={tactileButtonClasses({ variant: "surface", size: "md" })}
          >
            <Home aria-hidden className="size-4" />
            <span>{t("goHome")}</span>
          </Link>
        </div>
      </SurfaceCard>
    </div>
  );
}
