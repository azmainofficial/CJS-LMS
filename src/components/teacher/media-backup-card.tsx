"use client";

import { useState, useTransition } from "react";
import { Archive, CheckCircle2, Download, Film, Image as ImageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { markMediaBackedUp } from "@/server/actions/submissions";

export interface TeacherMediaItem {
  id: string;
  kind: "photo" | "video";
  sizeBytes: number;
  backedUp: boolean;
  archived: boolean;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function MediaBackupCard({ items }: { items: TeacherMediaItem[] }) {
  const t = useTranslations("TeacherReview");
  const [backedUpIds, setBackedUpIds] = useState<Set<string>>(
    () => new Set(items.filter((i) => i.backedUp).map((i) => i.id)),
  );
  const [, startTransition] = useTransition();

  if (items.length === 0) {
    return <p className="text-xs text-slate-500">{t("noPhotos")}</p>;
  }

  const photos = items.filter((i) => i.kind === "photo");
  const videos = items.filter((i) => i.kind === "video");

  function handleBackupClick(mediaId: string) {
    setBackedUpIds((prev) => new Set(prev).add(mediaId));
    startTransition(async () => {
      await markMediaBackedUp(mediaId);
    });
  }

  return (
    <div className="space-y-4">
      {/* Videos (with inline player + Download Backup + Archived status) */}
      {videos.length > 0 ? (
        <div className="space-y-3">
          {videos.map((v) => {
            const isBackedUp = backedUpIds.has(v.id);
            if (v.archived) {
              return (
                <div
                  key={v.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-semibold text-emerald-800"
                >
                  <Archive aria-hidden className="size-4 shrink-0 text-emerald-600" />
                  <span>{t("videoArchivedNotice")}</span>
                </div>
              );
            }

            return (
              <div
                key={v.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950"
              >
                <video
                  src={`/api/media/${v.id}`}
                  controls
                  preload="metadata"
                  className="max-h-96 w-full"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Film aria-hidden className="size-4 text-[#009B85]" />
                    {t("videoFileLabel", { size: formatSize(v.sizeBytes) })}
                    {isBackedUp ? (
                      <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 aria-hidden className="size-3" />
                        {t("backedUpBadge")}
                      </span>
                    ) : null}
                  </span>
                  <a
                    href={`/api/media/${v.id}?download=1`}
                    onClick={() => handleBackupClick(v.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#009B85] px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#008270]"
                  >
                    <Download aria-hidden className="size-3.5" />
                    {t("downloadBackupButton")}
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Photos Grid */}
      {photos.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {photos.map((m) => {
            const isBackedUp = backedUpIds.has(m.id);
            return (
              <div
                key={m.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >
                {m.archived ? (
                  <div className="flex aspect-square flex-col items-center justify-center bg-slate-50 p-4 text-center text-xs font-semibold text-slate-500">
                    <Archive aria-hidden className="mb-1.5 size-6 text-emerald-600" />
                    {t("photoArchivedNotice")}
                  </div>
                ) : (
                  <a
                    href={`/api/media/${m.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="block"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/media/${m.id}`}
                      alt={t("photoAlt")}
                      className="aspect-square w-full object-cover"
                    />
                  </a>
                )}
                {!m.archived ? (
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                      <ImageIcon aria-hidden className="size-3.5" />
                      {formatSize(m.sizeBytes)}
                    </span>
                    <a
                      href={`/api/media/${m.id}?download=1`}
                      onClick={() => handleBackupClick(m.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#009B85] hover:underline"
                    >
                      <Download aria-hidden className="size-3" />
                      {isBackedUp ? t("backedUpBadge") : t("backupShort")}
                    </a>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
