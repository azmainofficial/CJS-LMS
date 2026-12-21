"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("ErrorBoundary");

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-12 text-center">
      <span
        aria-hidden
        className="flex size-16 items-center justify-center rounded-3xl bg-primary/10 text-4xl"
      >
        🤖
      </span>
      <h1 className="mt-4 text-2xl font-extrabold tracking-tight">{t("title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("description")}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button type="button" onClick={reset} className="rounded-full font-bold">
          <RotateCcw aria-hidden className="size-4" />
          {t("tryAgain")}
        </Button>
        <Link
          href="/"
          className={buttonVariants({ variant: "outline", className: "rounded-full font-semibold" })}
        >
          {t("goHome")}
        </Link>
      </div>
    </div>
  );
}
