"use client";

import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

interface PreviewQuestion {
  id: string;
  prompt: string;
  options: string[];
  hint: string;
}

export function MissionPreviewQuiz({ questions }: { questions: PreviewQuestion[] }) {
  const t = useTranslations("MissionPreview");
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({});

  return (
    <ol className="space-y-4">
      {questions.map((q, index) => (
        <li key={q.id} className="rounded-2xl border bg-background p-4">
          <p className="text-sm font-bold">
            {index + 1}. {q.prompt}
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {q.options.map((opt, optIdx) => {
              const isChosen = selected[q.id] === optIdx;
              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() => setSelected((prev) => ({ ...prev, [q.id]: optIdx }))}
                  className={
                    isChosen
                      ? "rounded-xl border border-primary bg-primary/10 px-3 py-2 text-left text-xs font-semibold text-primary"
                      : "rounded-xl border bg-card px-3 py-2 text-left text-xs hover:bg-muted"
                  }
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {q.hint ? (
            <div className="mt-3">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs text-primary"
                onClick={() =>
                  setOpenHints((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                }
              >
                <Lightbulb aria-hidden className="size-3.5" />
                {t("mascotHint")}
              </Button>
              {openHints[q.id] ? (
                <p className="mt-1.5 rounded-xl bg-primary/5 px-3 py-2 text-xs text-muted-foreground">
                  🤖 {q.hint}
                </p>
              ) : null}
            </div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
