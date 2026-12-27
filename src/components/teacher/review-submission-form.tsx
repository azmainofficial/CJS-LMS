"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { AppLocale } from "@/i18n/config";
import { formatNumber } from "@/lib/i18n";
import { reviewSubmission } from "@/server/actions/submissions";

interface ReviewSubmissionFormProps {
  submissionId: string;
  initialStatus: "submitted" | "approved" | "revision_requested";
  missionXp: number;
  hasActiveVideo?: boolean;
}

export function ReviewSubmissionForm({
  submissionId,
  initialStatus,
  missionXp,
  hasActiveVideo = false,
}: ReviewSubmissionFormProps) {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("TeacherReview");

  const [marks, setMarks] = useState<string>("100");
  const [feedback, setFeedback] = useState<string>("");
  const [deleteVideoAfterApproval, setDeleteVideoAfterApproval] = useState(true);
  const [status, setStatus] = useState(initialStatus);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const snippets = [
    t("snippets.greatBuild"),
    t("snippets.awesomeExplain"),
    t("snippets.clearerPhoto"),
    t("snippets.checkWiring"),
  ];

  // Keyboard shortcut: Ctrl+Enter approves quickly during review sessions
  useEffect(() => {
    if (status !== "submitted") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !isPending) {
        e.preventDefault();
        handleDecision("approve");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, isPending, marks, feedback, deleteVideoAfterApproval]);

  if (status !== "submitted") {
    return (
      <div className="rounded-2xl border bg-muted/40 p-4 text-sm font-semibold">
        {t(`alreadyStatus.${status}`)}
      </div>
    );
  }

  function handleDecision(decision: "approve" | "revision_requested") {
    setNotice(null);
    startTransition(async () => {
      const parsedMarks =
        decision === "approve" && marks.trim() !== "" ? Number(marks) : null;

      const res = await reviewSubmission({
        submissionId,
        decision,
        marks: parsedMarks,
        feedback,
        deleteVideoAfterApproval: hasActiveVideo ? deleteVideoAfterApproval : false,
      });

      if (!res.ok) {
        setNotice({ kind: "error", text: t(`errors.${res.error}`) });
        return;
      }

      setStatus(decision === "approve" ? "approved" : "revision_requested");
      setNotice({
        kind: "success",
        text:
          decision === "approve"
            ? res.deletedVideoCount > 0
              ? t("approvedWithPurgeNotice", { xp: formatNumber(res.xpAwarded, locale) })
              : t("approvedNotice", { xp: formatNumber(res.xpAwarded, locale) })
            : t("revisionNotice"),
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-4 rounded-3xl border bg-card p-6 shadow-xs">
      <h2 className="text-base font-extrabold">{t("decisionHeading")}</h2>

      {notice ? (
        <p
          role={notice.kind === "error" ? "alert" : "status"}
          className={
            notice.kind === "error"
              ? "flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs font-semibold text-destructive"
              : "flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
          }
        >
          {notice.kind === "error" ? (
            <AlertCircle aria-hidden className="size-4 shrink-0" />
          ) : (
            <CheckCircle2 aria-hidden className="size-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold">{t("marksLabel")}</span>
          <input
            type="number"
            min={0}
            max={100}
            value={marks}
            onChange={(e) => setMarks(e.target.value)}
            className="h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold">{t("feedbackLabel")}</span>
          <div className="flex flex-wrap gap-1.5 pb-1">
            {snippets.map((snippet) => (
              <button
                key={snippet}
                type="button"
                onClick={() =>
                  setFeedback((prev) => (prev.trim() ? `${prev.trim()} ${snippet}` : snippet))
                }
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-[#009B85] hover:bg-teal-50 hover:text-[#007A68]"
              >
                <Sparkles aria-hidden className="size-3 text-[#009B85]" />
                {snippet}
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            maxLength={2000}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder={t("feedbackPlaceholder")}
            className="w-full rounded-xl border bg-background p-3 text-sm outline-none focus:border-primary"
          />
        </label>
      </div>

      {hasActiveVideo ? (
        <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900">
          <input
            type="checkbox"
            checked={deleteVideoAfterApproval}
            onChange={(e) => setDeleteVideoAfterApproval(e.target.checked)}
            className="mt-0.5 size-4 rounded border-amber-400 accent-[#009B85]"
          />
          <span className="space-y-0.5">
            <span className="flex items-center gap-1.5 font-bold">
              <Trash2 aria-hidden className="size-3.5 text-amber-700" />
              {t("autoDeleteVideoLabel")}
            </span>
            <span className="block text-[11px] text-amber-800/90">
              {t("autoDeleteVideoHint")}
            </span>
          </span>
        </label>
      ) : null}

      <p className="text-xs text-muted-foreground">
        {t("approveHint", { xp: formatNumber(missionXp, locale) })}
      </p>

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          disabled={isPending}
          onClick={() => handleDecision("approve")}
          className="rounded-full font-bold"
        >
          <CheckCircle2 aria-hidden className="size-4" />
          {t("approveButton")}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => handleDecision("revision_requested")}
          className="rounded-full font-semibold"
        >
          <RotateCcw aria-hidden className="size-4" />
          {t("requestChangesButton")}
        </Button>
      </div>
    </div>
  );
}
