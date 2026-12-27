"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Flag,
  Plus,
  Target,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/i18n/config";
import { formatDate, formatNumber, pick } from "@/lib/i18n";
import { progressPercent, type BatchSocialSettings } from "@/lib/social";
import {
  createTeamGoal,
  deleteTeamGoal,
  updateBatchSocialSettings,
} from "@/server/actions/social";

export interface BatchGoalRow {
  id: string;
  titleEn: string;
  titleBn: string;
  targetChapters: number;
  progress: number;
  completedAtIso: string | null;
  createdAtIso: string;
}

interface BatchGoalsManagerProps {
  batchId: string;
  initialSettings: BatchSocialSettings;
  goals: BatchGoalRow[];
}

export function BatchGoalsManager({
  batchId,
  initialSettings,
  goals,
}: BatchGoalsManagerProps) {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("BatchGoals");

  const [settings, setSettings] = useState<BatchSocialSettings>(initialSettings);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(
    null,
  );
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [removedIds, setRemovedIds] = useState<Set<string>>(() => new Set());

  const [titleEn, setTitleEn] = useState("");
  const [titleBn, setTitleBn] = useState("");
  const [target, setTarget] = useState("10");
  const [formError, setFormError] = useState<string | null>(null);

  const settingRows: Array<{
    field: keyof BatchSocialSettings;
    label: string;
    hint: string;
  }> = [
    {
      field: "leaderboardEnabled",
      label: t("leaderboardLabel"),
      hint: t("leaderboardHint"),
    },
    {
      field: "reactionsEnabled",
      label: t("reactionsLabel"),
      hint: t("reactionsHint"),
    },
  ];

  function handleToggle(field: keyof BatchSocialSettings) {
    if (isPending) return;
    const nextSettings: BatchSocialSettings = {
      ...settings,
      [field]: !settings[field],
    };
    setNotice(null);
    setBusyKey(`setting:${field}`);
    startTransition(async () => {
      const res = await updateBatchSocialSettings({
        batchId,
        leaderboardEnabled: nextSettings.leaderboardEnabled,
        reactionsEnabled: nextSettings.reactionsEnabled,
      });
      setBusyKey(null);
      if (res.ok) {
        setSettings(nextSettings);
        setNotice({ kind: "success", text: t("settingsSaved") });
        router.refresh();
      } else {
        setNotice({ kind: "error", text: t("errorNotice") });
      }
    });
  }

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    const trimmedEn = titleEn.trim();
    const trimmedBn = titleBn.trim();
    const parsedTarget = Number(target.trim());

    if (!trimmedEn || !trimmedBn) {
      setFormError(t("validationTitleRequired"));
      return;
    }
    if (trimmedEn.length > 160 || trimmedBn.length > 160) {
      setFormError(t("validationTitleTooLong"));
      return;
    }
    if (
      !Number.isInteger(parsedTarget) ||
      parsedTarget < 1 ||
      parsedTarget > 1000
    ) {
      setFormError(t("validationTargetInvalid"));
      return;
    }

    setFormError(null);
    setNotice(null);
    setBusyKey("create");
    startTransition(async () => {
      const res = await createTeamGoal({
        batchId,
        titleEn: trimmedEn,
        titleBn: trimmedBn,
        targetChapters: parsedTarget,
      });
      setBusyKey(null);
      if (res.ok) {
        setTitleEn("");
        setTitleBn("");
        setTarget("10");
        setNotice({ kind: "success", text: t("goalCreated") });
        router.refresh();
      } else {
        setNotice({ kind: "error", text: t("errorNotice") });
      }
    });
  }

  function handleDelete(goal: BatchGoalRow) {
    if (isPending) return;
    const title = pick(locale, { en: goal.titleEn, bn: goal.titleBn });
    if (!window.confirm(t("deleteConfirm", { title }))) return;

    setNotice(null);
    setBusyKey(`delete:${goal.id}`);
    startTransition(async () => {
      const res = await deleteTeamGoal(goal.id);
      setBusyKey(null);
      if (res.ok) {
        setRemovedIds((prev) => {
          const next = new Set(prev);
          next.add(goal.id);
          return next;
        });
        setNotice({ kind: "success", text: t("goalDeleted") });
        router.refresh();
      } else {
        setNotice({ kind: "error", text: t("errorNotice") });
      }
    });
  }

  const visibleGoals = goals.filter((goal) => !removedIds.has(goal.id));

  return (
    <div className="space-y-5">
      {notice ? (
        <p
          role="status"
          className={
            notice.kind === "success"
              ? "flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
              : "flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
          }
        >
          {notice.kind === "success" ? (
            <CheckCircle2 aria-hidden className="size-4 shrink-0" />
          ) : (
            <AlertCircle aria-hidden className="size-4 shrink-0" />
          )}
          {notice.text}
        </p>
      ) : null}

      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#009B85]">
            <Users aria-hidden className="size-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">{t("settingsTitle")}</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              {t("settingsSubtitle")}
            </p>
          </div>
        </div>

        <div className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-200/80">
          {settingRows.map((row) => {
            const checked = settings[row.field];
            const rowBusy = isPending && busyKey === `setting:${row.field}`;
            return (
              <div
                key={row.field}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">{row.label}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{row.hint}</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={
                      checked
                        ? "rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-[#007A68]"
                        : "rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500"
                    }
                  >
                    {checked ? t("onLabel") : t("offLabel")}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={row.label}
                    disabled={isPending}
                    onClick={() => handleToggle(row.field)}
                    className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors disabled:opacity-50 ${
                      checked
                        ? "border-[#007A68] bg-[#009B85]"
                        : "border-slate-300 bg-slate-200"
                    } ${rowBusy ? "opacity-70" : ""}`}
                  >
                    <span
                      aria-hidden
                      className={`inline-block size-6 rounded-full bg-white shadow-sm transition-transform ${
                        checked ? "translate-x-7" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#009B85]">
            <Flag aria-hidden className="size-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">{t("createTitle")}</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              {t("createSubtitle")}
            </p>
          </div>
        </div>

        <form onSubmit={handleCreate} className="mt-5 space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">
                {t("titleEnLabel")}
              </span>
              <input
                type="text"
                value={titleEn}
                maxLength={160}
                dir="ltr"
                placeholder={t("titleEnPlaceholder")}
                onChange={(event) => {
                  setTitleEn(event.target.value);
                  setFormError(null);
                }}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-[#009B85] focus:ring-2 focus:ring-teal-100"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">
                {t("titleBnLabel")}
              </span>
              <input
                type="text"
                value={titleBn}
                maxLength={160}
                dir="auto"
                lang="bn"
                placeholder={t("titleBnPlaceholder")}
                onChange={(event) => {
                  setTitleBn(event.target.value);
                  setFormError(null);
                }}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-[#009B85] focus:ring-2 focus:ring-teal-100"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,12rem)_1fr] sm:items-end">
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">
                {t("targetLabel")}
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={1000}
                step={1}
                value={target}
                onChange={(event) => {
                  setTarget(event.target.value);
                  setFormError(null);
                }}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-[#009B85] focus:ring-2 focus:ring-teal-100"
              />
            </label>
            <p className="text-xs leading-relaxed text-slate-500">{t("targetHint")}</p>
          </div>

          {formError ? (
            <p role="alert" className="text-xs font-semibold text-rose-600">
              {formError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#009B85] px-4 text-xs font-semibold text-white transition hover:bg-[#008270] disabled:opacity-45"
          >
            <Plus aria-hidden className="size-4" />
            {isPending && busyKey === "create" ? t("creatingButton") : t("createButton")}
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Target aria-hidden className="size-4 text-[#009B85]" />
          {t("goalsTitle")}
        </h2>

        {visibleGoals.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            {t("goalsEmpty")}
          </div>
        ) : (
          <ul className="space-y-3">
            {visibleGoals.map((goal) => {
              const title = pick(locale, { en: goal.titleEn, bn: goal.titleBn });
              const completed = Boolean(goal.completedAtIso);
              const pct = progressPercent(goal.progress, goal.targetChapters);
              const remaining = Math.max(0, goal.targetChapters - goal.progress);
              const deleteBusy = isPending && busyKey === `delete:${goal.id}`;

              return (
                <li
                  key={goal.id}
                  className={
                    completed
                      ? "rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-2xs"
                      : "rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs"
                  }
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                        {completed ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            <Trophy aria-hidden className="size-3" />
                            {t("completedBadge")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                            {t("activeBadge")}
                          </span>
                        )}
                      </div>
                      {completed && goal.completedAtIso ? (
                        <p className="mt-1 text-xs font-medium text-emerald-800">
                          {t("goalCompleteCheer")} ·{" "}
                          {t("completedOn", {
                            date: formatDate(new Date(goal.completedAtIso), locale),
                          })}
                        </p>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(goal)}
                      title={t("deleteButton")}
                      aria-label={t("deleteButton")}
                      className={`flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-45 ${
                        deleteBusy ? "opacity-60" : ""
                      }`}
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </button>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600">
                      <span>
                        {t("progressLabel", {
                          done: formatNumber(goal.progress, locale),
                          target: formatNumber(goal.targetChapters, locale),
                        })}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={t("progressAria")}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={pct}
                      className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100"
                    >
                      <div
                        className={`h-full rounded-full transition-[width] ${
                          completed ? "bg-emerald-500" : "bg-[#009B85]"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {!completed && remaining > 0 ? (
                      <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                        {t("goalRemaining", {
                          remaining: formatNumber(remaining, locale),
                        })}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
