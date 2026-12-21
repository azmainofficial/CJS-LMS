"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Archive,
  Camera,
  CheckCircle2,
  Clock,
  Film,
  Lock,
  Send,
  Trash2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ConfettiBurst } from "@/components/game/confetti-burst";
import { useGameSound } from "@/components/game/sound-provider";
import type { AppLocale } from "@/i18n/config";
import { formatNumber } from "@/lib/i18n";
import { submitMissionWork } from "@/server/actions/submissions";

export interface SubmissionMediaItem {
  id: string;
  kind: "photo" | "video";
  archived: boolean;
}

export interface LatestSubmissionView {
  id: string;
  attemptNumber: number;
  textAnswer: string;
  status: "submitted" | "approved" | "revision_requested";
  marks: number | null;
  feedback: string | null;
  media: SubmissionMediaItem[];
}

interface SubmissionPanelProps {
  missionId: string;
  quizPassed: boolean;
  latestSubmission: LatestSubmissionView | null;
}

const MAX_PHOTOS = 3;
const MAX_VIDEO_BYTES = 12 * 1024 * 1024; // 12 MB cap for 1 GB Supabase budget (50+ students)

async function compressImageToWebpOrJpeg(file: File): Promise<File> {
  if (typeof window === "undefined") return file;
  const bitmap = await createImageBitmap(file);
  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.78),
  );
  if (!blob) return file;
  return new File([blob], "submission.jpg", { type: "image/jpeg" });
}

export function SubmissionPanel({
  missionId,
  quizPassed,
  latestSubmission,
}: SubmissionPanelProps) {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("StudentSubmission");
  const { play } = useGameSound();

  const [textAnswer, setTextAnswer] = useState("");
  const [uploadedPhotos, setUploadedPhotos] = useState<{ id: string; url: string }[]>([]);
  const [uploadedVideo, setUploadedVideo] = useState<{
    id: string;
    url: string;
    sizeMb: string;
  } | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [isPending, startTransition] = useTransition();

  if (!quizPassed) {
    return (
      <div className="rbx-track flex items-center gap-3 rounded-2xl p-5 text-sm font-bold text-[#3B5980]">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#F59E0B] shadow-xs">
          <Lock aria-hidden className="size-5" />
        </span>
        <span>{t("lockedUntilQuiz")}</span>
      </div>
    );
  }

  async function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    const remainingSlots = MAX_PHOTOS - uploadedPhotos.length;
    if (remainingSlots <= 0) return;

    setError(null);
    setUploadingPhoto(true);
    try {
      for (const rawFile of files.slice(0, remainingSlots)) {
        let toUpload = rawFile;
        try {
          toUpload = await compressImageToWebpOrJpeg(rawFile);
        } catch {
          // Server still validates & re-encodes with sharp to compact WebP.
        }

        const fd = new FormData();
        fd.set("missionId", missionId);
        fd.set("file", toUpload);

        const res = await fetch("/api/uploads/photo", { method: "POST", body: fd });
        const data = (await res.json()) as {
          ok?: boolean;
          mediaId?: string;
          url?: string;
          error?: string;
        };

        if (!res.ok || !data.ok || !data.mediaId || !data.url) {
          play("wrong");
          setError(t(`uploadErrors.${data.error ?? "uploadFailed"}`));
          break;
        }
        play("pop");
        setUploadedPhotos((prev) => [...prev, { id: data.mediaId!, url: data.url! }]);
      }
    } catch {
      play("wrong");
      setError(t("uploadErrors.uploadFailed"));
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleVideoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const allowedTypes = ["video/mp4", "video/webm", "video/quicktime"];
    const mimeType = file.type || "video/mp4";
    if (!allowedTypes.includes(mimeType)) {
      play("wrong");
      setError(t("uploadErrors.unsupportedVideoType"));
      return;
    }

    if (file.size > MAX_VIDEO_BYTES) {
      play("wrong");
      setError(t("uploadErrors.videoTooLarge"));
      return;
    }

    setError(null);
    setUploadingVideo(true);
    try {
      // 1. Request signed direct-upload ticket (bypasses Vercel 4.5 MB serverless cap)
      const ticketRes = await fetch("/api/uploads/video/ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missionId,
          mimeType,
          sizeBytes: file.size,
        }),
      });
      const ticket = (await ticketRes.json()) as {
        ok?: boolean;
        mediaId?: string;
        uploadUrl?: string;
        error?: string;
      };

      if (!ticketRes.ok || !ticket.ok || !ticket.mediaId || !ticket.uploadUrl) {
        play("wrong");
        setError(t(`uploadErrors.${ticket.error ?? "uploadFailed"}`));
        return;
      }

      // 2. Upload video directly to Supabase Storage (or local fallback)
      const putRes = await fetch(ticket.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": mimeType },
        body: file,
      });
      if (!putRes.ok) {
        play("wrong");
        setError(t("uploadErrors.uploadFailed"));
        return;
      }

      // 3. Finalize video record
      const completeRes = await fetch("/api/uploads/video/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mediaId: ticket.mediaId }),
      });
      const completed = (await completeRes.json()) as {
        ok?: boolean;
        mediaId?: string;
        url?: string;
        error?: string;
      };

      if (!completeRes.ok || !completed.ok || !completed.mediaId || !completed.url) {
        play("wrong");
        setError(t(`uploadErrors.${completed.error ?? "uploadFailed"}`));
        return;
      }

      play("pop");
      setUploadedVideo({
        id: completed.mediaId,
        url: completed.url,
        sizeMb: (file.size / (1024 * 1024)).toFixed(1),
      });
    } catch {
      play("wrong");
      setError(t("uploadErrors.uploadFailed"));
    } finally {
      setUploadingVideo(false);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmittedNotice(false);
    const mediaIds = [
      ...uploadedPhotos.map((m) => m.id),
      ...(uploadedVideo ? [uploadedVideo.id] : []),
    ];

    startTransition(async () => {
      const res = await submitMissionWork({
        missionId,
        textAnswer,
        mediaIds,
      });
      if (!res.ok) {
        play("wrong");
        setError(t(`errors.${res.error}`));
        return;
      }
      play("fanfare");
      setConfettiTrigger((c) => c + 1);
      setTextAnswer("");
      setUploadedPhotos([]);
      setUploadedVideo(null);
      setSubmittedNotice(true);
      router.refresh();
    });
  }

  const canSubmit =
    !latestSubmission || latestSubmission.status === "revision_requested";
  const busyUploading = uploadingPhoto || uploadingVideo;

  const latestPhotos = latestSubmission?.media.filter((m) => m.kind === "photo") ?? [];
  const latestVideos = latestSubmission?.media.filter((m) => m.kind === "video") ?? [];

  return (
    <div className="space-y-4">
      <ConfettiBurst trigger={confettiTrigger} />

      {/* Latest submission card */}
      {latestSubmission ? (
        <div
          className={
            latestSubmission.status === "approved"
              ? "space-y-3 rounded-3xl border-2 border-[#86F7C7] bg-[#E6FAF2]/90 p-5"
              : latestSubmission.status === "revision_requested"
                ? "space-y-3 rounded-3xl border-2 border-[#FFE082] bg-[#FFF8DB]/90 p-5"
                : "space-y-3 rounded-3xl border border-white/90 bg-white/75 p-5"
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#0F274A]">
              {latestSubmission.status === "approved" ? (
                <CheckCircle2 aria-hidden className="size-4 text-[#00B06F]" />
              ) : latestSubmission.status === "revision_requested" ? (
                <AlertCircle aria-hidden className="size-4 text-[#F59E0B]" />
              ) : (
                <Clock aria-hidden className="size-4 text-[#00A2FF]" />
              )}
              {t(`status.${latestSubmission.status}`)}
            </span>
            {latestSubmission.marks !== null ? (
              <span className="rounded-full border border-[#FFE082] bg-white px-3 py-0.5 text-xs font-black text-[#B45309]">
                {t("marksLabel", { marks: formatNumber(latestSubmission.marks, locale) })}
              </span>
            ) : null}
          </div>

          <p className="whitespace-pre-wrap text-xs font-semibold leading-relaxed text-[#0F274A]">
            {latestSubmission.textAnswer}
          </p>

          {latestPhotos.length > 0 ? (
            <div className="grid grid-cols-3 gap-2.5">
              {latestPhotos.map((m) =>
                m.archived ? (
                  <div
                    key={m.id}
                    className="flex aspect-square flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-white/70 p-2 text-center text-[11px] font-bold text-[#47648A]"
                  >
                    <Archive aria-hidden className="mb-1 size-5 text-[#009B85]" />
                    {t("mediaArchived")}
                  </div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={m.id}
                    src={`/api/media/${m.id}`}
                    alt={t("photoAlt")}
                    className="aspect-square w-full rounded-2xl border-2 border-white object-cover shadow-sm"
                  />
                ),
              )}
            </div>
          ) : null}

          {latestVideos.length > 0 ? (
            <div className="space-y-2">
              {latestVideos.map((v) =>
                v.archived ? (
                  <div
                    key={v.id}
                    className="flex items-center gap-2 rounded-2xl border border-[#86F7C7] bg-white/80 px-3.5 py-2.5 text-xs font-bold text-[#007547]"
                  >
                    <Archive aria-hidden className="size-4 shrink-0" />
                    <span>{t("videoArchivedNotice")}</span>
                  </div>
                ) : (
                  <video
                    key={v.id}
                    src={`/api/media/${v.id}`}
                    controls
                    preload="metadata"
                    className="max-h-64 w-full rounded-2xl border-2 border-white bg-slate-900 shadow-sm"
                  />
                ),
              )}
            </div>
          ) : null}

          {latestSubmission.feedback ? (
            <div className="rounded-2xl border border-white/90 bg-white/90 p-3.5 text-xs">
              <span className="font-black text-[#0077CC]">{t("teacherFeedbackLabel")}: </span>
              <span className="font-semibold text-[#0F274A]">{latestSubmission.feedback}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {submittedNotice ? (
        <p
          role="status"
          className="rounded-2xl border-2 border-[#86F7C7] bg-[#E6FAF2] px-4 py-3 text-xs font-black text-[#007547]"
        >
          {t("submittedNotice")}
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-2xl border-2 border-[#FFADC3] bg-[#FFF0F4] px-4 py-3 text-xs font-black text-[#C21242]"
        >
          {error}
        </p>
      ) : null}

      {canSubmit ? (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-white/90 bg-white/80 p-5 shadow-xs"
        >
          <label className="block space-y-1.5">
            <span className="text-xs font-black text-[#0F274A]">{t("answerLabel")}</span>
            <textarea
              required
              rows={4}
              maxLength={2000}
              value={textAnswer}
              onChange={(e) => setTextAnswer(e.target.value)}
              placeholder={t("answerPlaceholder")}
              className="w-full rounded-2xl border-2 border-[#D2E6FA] bg-white p-3.5 text-sm font-medium text-[#0F274A] outline-none transition focus:border-[#00A2FF]"
            />
          </label>

          {/* Photos Upload Row */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-[#0F274A]">
                {t("photosLabel", {
                  count: formatNumber(uploadedPhotos.length, locale),
                  max: formatNumber(MAX_PHOTOS, locale),
                })}
              </span>
              {uploadedPhotos.length < MAX_PHOTOS ? (
                <label className="rbx-btn-blue inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black">
                  <Camera aria-hidden className="size-3.5" />
                  <span>{uploadingPhoto ? t("uploading") : t("addPhotoButton")}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={busyUploading}
                    onChange={handlePhotoSelect}
                    className="sr-only"
                  />
                </label>
              ) : null}
            </div>

            {uploadedPhotos.length > 0 ? (
              <div className="grid grid-cols-3 gap-2.5">
                {uploadedPhotos.map((item) => (
                  <div key={item.id} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.url}
                      alt={t("photoAlt")}
                      className="aspect-square w-full rounded-2xl border-2 border-white object-cover shadow-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        play("click");
                        setUploadedPhotos((prev) => prev.filter((m) => m.id !== item.id));
                      }}
                      aria-label={t("removePhoto")}
                      className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-white/95 text-[#FF2E63] shadow-sm transition hover:scale-110"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {/* Short Demo Video Upload Row (<= 12 MB) */}
          <div className="space-y-2.5 rounded-2xl border border-[#DCEBFA] bg-[#F4F9FF]/80 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-black text-[#0F274A]">{t("videoLabel")}</p>
                <p className="text-[11px] font-semibold text-[#47648A]">{t("videoHint")}</p>
              </div>
              {!uploadedVideo ? (
                <label className="rbx-btn-purple inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black">
                  <Film aria-hidden className="size-3.5" />
                  <span>{uploadingVideo ? t("uploadingVideo") : t("addVideoButton")}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    disabled={busyUploading}
                    onChange={handleVideoSelect}
                    className="sr-only"
                  />
                </label>
              ) : null}
            </div>

            {uploadedVideo ? (
              <div className="relative overflow-hidden rounded-2xl border-2 border-white bg-slate-900">
                <video
                  src={uploadedVideo.url}
                  controls
                  preload="metadata"
                  className="max-h-56 w-full"
                />
                <div className="flex items-center justify-between bg-white px-3 py-2 text-xs font-bold text-[#0F274A]">
                  <span>
                    {t("videoReadyBadge", { size: uploadedVideo.sizeMb })}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      play("click");
                      setUploadedVideo(null);
                    }}
                    className="inline-flex items-center gap-1 text-[#FF2E63] hover:underline"
                  >
                    <Trash2 aria-hidden className="size-3.5" />
                    {t("removeVideo")}
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isPending || busyUploading || !textAnswer.trim()}
            className="rbx-btn-play inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-black uppercase disabled:opacity-50 sm:w-auto sm:px-8"
          >
            <Send aria-hidden className="size-4" />
            {isPending
              ? t("submitting")
              : latestSubmission?.status === "revision_requested"
                ? t("resubmitButton")
                : t("submitButton")}
          </button>
        </form>
      ) : null}
    </div>
  );
}
