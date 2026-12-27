"use client";

import { useState, useTransition } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import type { AvatarConfig } from "@/lib/validation/avatar";
import {
  REACTION_STICKERS,
  type ReactionStickerKey,
} from "@/lib/social";
import { sendStickerReaction } from "@/server/actions/social";

export interface CommunityFeedItem {
  key: string;
  studentId: string;
  missionId: string;
  studentName: string;
  studentAvatar: Partial<AvatarConfig> | null;
  missionTitle: string;
  chapterLabel: string;
  dateLabel: string;
  counts: Record<ReactionStickerKey, number>;
  mySticker: ReactionStickerKey | null;
}

interface CommunityFeedProps {
  batchId: string;
  reactionsEnabled: boolean;
  initialItems: CommunityFeedItem[];
}

export function CommunityFeed({
  batchId,
  reactionsEnabled,
  initialItems,
}: CommunityFeedProps) {
  const t = useTranslations("Community");
  const [items, setItems] = useState<CommunityFeedItem[]>(initialItems);
  const [notice, setNotice] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const stickerLabels: Record<ReactionStickerKey, string> = {
    clap: t("stickers.clap"),
    rocket: t("stickers.rocket"),
    bulb: t("stickers.bulb"),
    robot: t("stickers.robot"),
    star: t("stickers.star"),
    fire: t("stickers.fire"),
    trophy: t("stickers.trophy"),
    heart: t("stickers.heart"),
  };

  function handleReact(item: CommunityFeedItem, sticker: ReactionStickerKey) {
    if (!reactionsEnabled || isPending) return;
    setNotice(null);

    startTransition(async () => {
      const res = await sendStickerReaction({
        batchId,
        toStudentId: item.studentId,
        missionId: item.missionId,
        sticker,
      });

      if (!res.ok) {
        if (res.error === "rateLimited") {
          setNotice({ kind: "error", text: t("errorRateLimited") });
        } else if (res.error === "reactionsDisabled") {
          setNotice({ kind: "error", text: t("errorReactionsDisabled") });
        } else {
          setNotice({ kind: "error", text: t("errorGeneric") });
        }
        return;
      }

      const sentSticker = res.sticker;
      setItems((prev) =>
        prev.map((entry) => {
          if (entry.key !== item.key) return entry;
          if (entry.mySticker === sentSticker) return entry;

          const nextCounts: Record<ReactionStickerKey, number> = { ...entry.counts };
          if (entry.mySticker) {
            nextCounts[entry.mySticker] = Math.max(
              0,
              (nextCounts[entry.mySticker] ?? 0) - 1,
            );
          }
          nextCounts[sentSticker] = (nextCounts[sentSticker] ?? 0) + 1;
          return { ...entry, counts: nextCounts, mySticker: sentSticker };
        }),
      );
      setNotice({ kind: "success", text: t("reactionSent") });
    });
  }

  if (items.length === 0) {
    return (
      <div className="rbx-panel rounded-3xl px-5 py-8 text-center text-sm font-semibold text-[#47648A]">
        {t("feedEmpty")}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {notice ? (
        <p
          role="status"
          className={
            notice.kind === "success"
              ? "flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800"
              : "flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700"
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

      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.key} className="rbx-panel rounded-3xl p-4 sm:p-5">
            <div className="flex flex-wrap items-start gap-3">
              <AvatarRenderer avatar={item.studentAvatar} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-[#0F274A]">{item.studentName}</p>
                <p className="mt-0.5 text-sm font-bold text-[#1E3A5F]">
                  {item.missionTitle}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#47648A]">
                  <span className="rounded-full bg-[#EAF6FF] px-2 py-0.5 font-black text-[#0077CC]">
                    {item.chapterLabel}
                  </span>
                  <span>{item.dateLabel}</span>
                </div>
              </div>
            </div>

            {reactionsEnabled ? (
              <div className="mt-3 border-t border-white/70 pt-3">
                <div className="flex flex-wrap gap-1.5">
                  {REACTION_STICKERS.map((sticker) => {
                    const count = item.counts[sticker.key] ?? 0;
                    const isMine = item.mySticker === sticker.key;
                    const stickerLabel = stickerLabels[sticker.key];
                    return (
                      <button
                        key={sticker.key}
                        type="button"
                        disabled={isPending}
                        aria-pressed={isMine}
                        aria-label={t("reactWith", { sticker: stickerLabel })}
                        title={t("reactWith", { sticker: stickerLabel })}
                        onClick={() => handleReact(item, sticker.key)}
                        className={
                          isMine
                            ? "inline-flex h-10 min-w-11 items-center justify-center gap-1 rounded-full border-2 border-[#00A2FF] bg-[#EAF6FF] px-2.5 text-base font-black text-[#0F274A] shadow-sm transition disabled:opacity-60"
                            : "inline-flex h-10 min-w-11 items-center justify-center gap-1 rounded-full border-2 border-white/90 bg-white/80 px-2.5 text-base font-black text-[#0F274A] shadow-sm transition hover:-translate-y-0.5 hover:border-[#9AD8FF] disabled:opacity-60"
                        }
                      >
                        <span aria-hidden>{sticker.emoji}</span>
                        {count > 0 ? (
                          <span className="text-[11px] font-black text-[#0077CC]">
                            {count}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
