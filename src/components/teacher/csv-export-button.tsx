"use client";

import { Download } from "lucide-react";
import { escapeCsvCell } from "@/lib/schedule-utils";

interface CsvExportButtonProps {
  filename: string;
  headers: string[];
  rows: (string | number)[][];
  label: string;
}

export function CsvExportButton({ filename, headers, rows, label }: CsvExportButtonProps) {
  function handleDownload() {
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((row) => row.map(escapeCsvCell).join(",")),
    ];
    // UTF-8 BOM ensures Bengali text opens cleanly in Microsoft Excel
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-[#009B85] hover:text-[#009B85]"
    >
      <Download aria-hidden className="size-3.5" />
      {label}
    </button>
  );
}
