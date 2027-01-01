"use client";

import Link from "next/link";
import { LayoutDashboard, RotateCcw, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  SurfaceCard,
  TactileButton,
  tactileButtonClasses,
} from "@/components/fieldbook";

export default function AdminGroupError({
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
    <div className="cj-canvas-ops flex min-h-screen flex-1 items-center justify-center px-4 py-12">
      <SurfaceCard
        as="section"
        tone="ops"
        padding="lg"
        className="w-full max-w-md text-center"
      >
        <div className="flex justify-center">
          <span
            aria-hidden
            className="flex size-14 items-center justify-center rounded-2xl border border-[var(--ops-violet)]/25 bg-[#F3EEFF] text-[var(--ops-violet)]"
          >
            <ShieldAlert className="size-7" />
          </span>
        </div>

        <h1 className="font-display mt-4 text-xl font-bold tracking-tight text-[var(--ink-primary)] text-balance sm:text-2xl">
          {t("adminTitle")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed font-medium text-[var(--ink-secondary)]">
          {t("adminDescription")}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <TactileButton
            type="button"
            variant="violet"
            onClick={handleRetry}
            className="rounded-xl border shadow-xs"
          >
            <RotateCcw aria-hidden className="size-4" />
            {t("tryAgain")}
          </TactileButton>
          <Link
            href="/admin"
            className={tactileButtonClasses({ variant: "opsSecondary", size: "md" })}
          >
            <LayoutDashboard aria-hidden className="size-4" />
            {t("backToAdmin")}
          </Link>
        </div>
      </SurfaceCard>
    </div>
  );
}
