"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import { Button } from "@/components/ui/button";
import type { AvatarConfig } from "@/lib/validation/avatar";
import { saveAttendance } from "@/server/actions/attendance";

export interface AttendanceRow {
  studentId: string;
  name: string;
  avatar: AvatarConfig | null;
  status: "present" | "absent";
}

interface AttendanceGridProps {
  batchId: string;
  classDate: string;
  initialRows: AttendanceRow[];
}

export function AttendanceGrid({
  batchId,
  classDate,
  initialRows,
}: AttendanceGridProps) {
  const router = useRouter();
  const t = useTranslations("TeacherAttendance");

  const [statuses, setStatuses] = useState<Record<string, "present" | "absent">>(() => {
    const map: Record<string, "present" | "absent"> = {};
    for (const r of initialRows) map[r.studentId] = r.status;
    return map;
  });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSave() {
    setSaved(false);
    setError(null);
    startTransition(async () => {
      const entries = initialRows.map((r) => ({
        studentId: r.studentId,
        status: statuses[r.studentId] ?? "present",
      }));
      const res = await saveAttendance({ batchId, classDate, entries });
      if (!res.ok) {
        setError(t("saveError"));
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {initialRows.map((row) => {
          const current = statuses[row.studentId] ?? "present";
          return (
            <li
              key={row.studentId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-3.5 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <AvatarRenderer avatar={row.avatar} size="sm" />
                <span className="text-sm font-bold">{row.name}</span>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSaved(false);
                    setStatuses((prev) => ({ ...prev, [row.studentId]: "present" }));
                  }}
                  className={
                    current === "present"
                      ? "rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs"
                      : "rounded-full border bg-background px-3.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
                  }
                >
                  {t("present")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSaved(false);
                    setStatuses((prev) => ({ ...prev, [row.studentId]: "absent" }));
                  }}
                  className={
                    current === "absent"
                      ? "rounded-full bg-destructive px-3.5 py-1.5 text-xs font-bold text-destructive-foreground shadow-xs"
                      : "rounded-full border bg-background px-3.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
                  }
                >
                  {t("absent")}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {saved ? (
        <p
          role="status"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400"
        >
          <CheckCircle2 aria-hidden className="size-4" />
          {t("savedNotice")}
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs font-semibold text-destructive">
          {error}
        </p>
      ) : null}

      <div>
        <Button
          type="button"
          disabled={isPending || initialRows.length === 0}
          onClick={handleSave}
          className="rounded-full font-bold"
        >
          <Save aria-hidden className="size-4" />
          {isPending ? t("saving") : t("saveButton")}
        </Button>
      </div>
    </div>
  );
}
