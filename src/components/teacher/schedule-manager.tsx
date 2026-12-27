"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/i18n/config";
import { formatDate, formatNumber } from "@/lib/i18n";
import { clearMissionSchedule, setMissionSchedule } from "@/server/actions/schedules";

export interface ScheduleMissionRow {
  missionId: string;
  position: number;
  title: string;
  unlockAtIso: string | null;
}

function toLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ScheduleManager({
  batchId,
  rows,
}: {
  batchId: string;
  rows: ScheduleMissionRow[];
}) {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("TeacherSchedule");

  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.map((r) => [r.missionId, toLocalInputValue(r.unlockAtIso)])),
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSave(missionId: string) {
    const val = values[missionId];
    if (!val) return;
    setNotice(null);
    setBusyId(missionId);
    startTransition(async () => {
      const res = await setMissionSchedule({
        batchId,
        missionId,
        unlockAt: new Date(val).toISOString(),
      });
      setBusyId(null);
      setNotice(res.ok ? t("savedNotice") : t("errorNotice"));
      if (res.ok) router.refresh();
    });
  }

  function handleClear(missionId: string) {
    setNotice(null);
    setBusyId(missionId);
    startTransition(async () => {
      const res = await clearMissionSchedule({ batchId, missionId });
      setBusyId(null);
      if (res.ok) {
        setValues((prev) => ({ ...prev, [missionId]: "" }));
        setNotice(t("clearedNotice"));
        router.refresh();
      } else {
        setNotice(t("errorNotice"));
      }
    });
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
        {t("empty")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {notice ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
        >
          <CheckCircle2 aria-hidden className="size-4" />
          {notice}
        </p>
      ) : null}

      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
        {rows.map((row) => {
          const currentVal = values[row.missionId] ?? "";
          const isDue = row.unlockAtIso ? new Date(row.unlockAtIso) <= new Date() : false;
          const busy = isPending && busyId === row.missionId;

          return (
            <li
              key={row.missionId}
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-[#007A68]">
                    {t("chapterLabel", { number: formatNumber(row.position, locale) })}
                  </span>
                  {row.unlockAtIso ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isDue
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-sky-50 text-sky-700"
                      }`}
                    >
                      {isDue
                        ? t("statusUnlocked")
                        : t("statusScheduled", {
                            date: formatDate(new Date(row.unlockAtIso), locale),
                          })}
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                      {t("statusManual")}
                    </span>
                  )}
                </div>
                <p className="mt-1 truncate text-sm font-bold text-slate-900">{row.title}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="datetime-local"
                  value={currentVal}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, [row.missionId]: e.target.value }))
                  }
                  aria-label={row.title}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 outline-none focus:border-[#009B85]"
                />
                <button
                  type="button"
                  disabled={busy || !currentVal}
                  onClick={() => handleSave(row.missionId)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#009B85] px-3 text-xs font-semibold text-white transition hover:bg-[#008270] disabled:opacity-45"
                >
                  <CalendarClock aria-hidden className="size-3.5" />
                  {t("saveButton")}
                </button>
                {row.unlockAtIso ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleClear(row.missionId)}
                    title={t("clearButton")}
                    aria-label={t("clearButton")}
                    className="flex size-9 items-center justify-center rounded-lg border border-slate-200 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 aria-hidden className="size-3.5" />
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
