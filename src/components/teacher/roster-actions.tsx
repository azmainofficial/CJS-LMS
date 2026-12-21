"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Award, CheckCircle2, Unlock, UserX } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { AppLocale } from "@/i18n/config";
import { pick } from "@/lib/i18n";
import { markAbsent } from "@/server/actions/attendance";
import { awardBadge } from "@/server/actions/rewards";
import { manualUnlockMission } from "@/server/actions/submissions";

interface RosterActionsProps {
  batchId: string;
  studentId: string;
  nextLockedMission: { id: string; position: number; titleEn: string; titleBn: string } | null;
  teacherBadges: { id: string; titleEn: string; titleBn: string }[];
  isAbsentToday: boolean;
}

export function RosterActions({
  batchId,
  studentId,
  nextLockedMission,
  teacherBadges,
  isAbsentToday,
}: RosterActionsProps) {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("TeacherBatch");

  const [showBadgeForm, setShowBadgeForm] = useState(false);
  const [selectedBadgeId, setSelectedBadgeId] = useState(teacherBadges[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleUnlock() {
    if (!nextLockedMission) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await manualUnlockMission({
        studentId,
        missionId: nextLockedMission.id,
      });
      setFeedback(res.ok ? t("unlockedNotice") : t("actionFailed"));
      if (res.ok) router.refresh();
    });
  }

  function handleMarkAbsent() {
    setFeedback(null);
    startTransition(async () => {
      const res = await markAbsent({ batchId, studentId });
      setFeedback(res.ok ? t("markedAbsentNotice") : t("actionFailed"));
      if (res.ok) router.refresh();
    });
  }

  function handleAwardBadge(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedBadgeId) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await awardBadge({
        studentId,
        badgeId: selectedBadgeId,
        note,
      });
      if (!res.ok) {
        setFeedback(t("actionFailed"));
        return;
      }
      setFeedback(res.alreadyHadBadge ? t("badgeAlreadyOwned") : t("badgeAwardedNotice"));
      setNote("");
      setShowBadgeForm(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {nextLockedMission ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={handleUnlock}
            className="h-7 rounded-xl px-2.5 text-xs"
          >
            <Unlock aria-hidden className="size-3" />
            {t("manualUnlockButton", { number: nextLockedMission.position })}
          </Button>
        ) : null}

        {teacherBadges.length > 0 ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => setShowBadgeForm((v) => !v)}
            className="h-7 rounded-xl px-2.5 text-xs"
          >
            <Award aria-hidden className="size-3 text-amber-600" />
            {t("awardBadgeButton")}
          </Button>
        ) : null}

        {!isAbsentToday ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={handleMarkAbsent}
            className="h-7 rounded-xl px-2.5 text-xs text-muted-foreground hover:text-destructive"
          >
            <UserX aria-hidden className="size-3" />
            {t("markAbsentToday")}
          </Button>
        ) : null}
      </div>

      {showBadgeForm ? (
        <form
          onSubmit={handleAwardBadge}
          className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/40 p-2.5"
        >
          <select
            value={selectedBadgeId}
            onChange={(e) => setSelectedBadgeId(e.target.value)}
            className="h-8 rounded-lg border bg-background px-2 text-xs"
          >
            {teacherBadges.map((b) => (
              <option key={b.id} value={b.id}>
                {pick(locale, { en: b.titleEn, bn: b.titleBn })}
              </option>
            ))}
          </select>
          <input
            type="text"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("badgeNotePlaceholder")}
            className="h-8 min-w-[140px] flex-1 rounded-lg border bg-background px-2.5 text-xs"
          />
          <Button type="submit" size="sm" disabled={isPending} className="h-8 rounded-lg text-xs">
            {t("sendBadge")}
          </Button>
        </form>
      ) : null}

      {feedback ? (
        <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
          <CheckCircle2 aria-hidden className="size-3" />
          {feedback}
        </p>
      ) : null}
    </div>
  );
}
