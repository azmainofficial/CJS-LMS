"use client";

import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";

/** Client-side print / Save-as-PDF trigger for the public parent report. */
export function PrintReportButton() {
  const t = useTranslations("ParentReport");

  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rbx-btn-blue report-no-print inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-black print:hidden"
    >
      <Printer aria-hidden className="size-4" />
      {t("printButton")}
    </button>
  );
}
