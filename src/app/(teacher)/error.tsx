"use client";

import Link from "next/link";
import { AlertTriangle, LayoutDashboard, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  SurfaceCard,
  TactileButton,
  tactileButtonClasses,
} from "@/components/fieldbook";

export default function TeacherGroupError({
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
            className="flex size-14 items-center justify-center rounded-2xl border border-[var(--brand-teal)]/25 bg-[#E6F7F4] text-[var(--brand-teal)]"
          >
            <AlertTriangle className="size-7" />
          </span>
        </div>

        <h1 className="font-display mt-4 text-xl font-bold tracking-tight text-[var(--ink-primary)] text-balance sm:text-2xl">
          {t("teacherTitle")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed font-medium text-[var(--ink-secondary)]">
          {t("teacherDescription")}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <TactileButton type="button" variant="opsPrimary" onClick={handleRetry}>
            <RotateCcw aria-hidden className="size-4" />
            {t("tryAgain")}
          </TactileButton>
          <Link
            href="/teacher"
            className={tactileButtonClasses({ variant: "opsSecondary", size: "md" })}
          >
            <LayoutDashboard aria-hidden className="size-4" />
            {t("backToTeacher")}
          </Link>
        </div>
      </SurfaceCard>
    </div>
  );
}
