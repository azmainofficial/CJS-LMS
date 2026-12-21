"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { createDraft } from "@/server/actions/missions";

interface NewMissionFormProps {
  courseId: string;
}

export function NewMissionForm({ courseId }: NewMissionFormProps) {
  const router = useRouter();
  const t = useTranslations("MissionNew");
  const [titleEn, setTitleEn] = useState("");
  const [titleBn, setTitleBn] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createDraft({ courseId, titleEn, titleBn });
      if (!res.ok) {
        setError(t(`errors.${res.error}`));
        return;
      }
      router.push(`/teacher/courses/${courseId}/missions/${res.data.missionId}/edit`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-3xl border bg-card p-6 shadow-xs">
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">{t("titleEnLabel")}</span>
          <input
            type="text"
            required
            maxLength={160}
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            placeholder={t("titleEnPlaceholder")}
            className="h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">{t("titleBnLabel")}</span>
          <input
            type="text"
            required
            maxLength={160}
            value={titleBn}
            onChange={(e) => setTitleBn(e.target.value)}
            placeholder={t("titleBnPlaceholder")}
            className="h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
          />
        </label>
      </div>

      <p className="text-xs text-muted-foreground">{t("orderNote")}</p>

      <Button type="submit" disabled={isPending} className="rounded-full">
        {isPending ? t("creating") : t("submit")}
      </Button>
    </form>
  );
}
