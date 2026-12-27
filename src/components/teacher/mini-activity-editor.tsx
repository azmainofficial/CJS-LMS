"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Image as ImageIcon,
  ImageOff,
  ListOrdered,
  Plus,
  Puzzle,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/i18n/config";
import { formatNumber } from "@/lib/i18n";
import {
  isValidMiniActivityImagePath,
  MINI_ACTIVITY_KINDS,
  MINI_ACTIVITY_LIMITS,
  parseMiniActivityPayload,
  type MiniActivityKind,
  type MiniActivityPayload,
} from "@/lib/mini-activities";
import {
  deleteMissionMiniActivity,
  saveMissionMiniActivity,
} from "@/server/actions/mini-activities";

export interface MiniActivityEditorProps {
  missionId: string;
  initialActivity?: {
    id: string;
    kind: MiniActivityKind;
    titleEn: string;
    titleBn: string;
    payload: unknown;
  } | null;
}

interface MatchingRow {
  id: string;
  leftEn: string;
  leftBn: string;
  rightEn: string;
  rightBn: string;
}

interface SequencingRow {
  id: string;
  en: string;
  bn: string;
}

interface LabelRow {
  id: string;
  en: string;
  bn: string;
}

interface HotspotRow {
  id: string;
  labelId: string;
  x: string;
  y: string;
}

interface InitialEditorState {
  kind: MiniActivityKind;
  titleEn: string;
  titleBn: string;
  matchingRows: MatchingRow[];
  sequencingRows: SequencingRow[];
  imagePath: string;
  labelRows: LabelRow[];
  hotspotRows: HotspotRow[];
}

const FIELD_CLASS =
  "min-h-11 w-full rounded-2xl border-2 bg-white/85 px-3.5 py-2 text-sm font-semibold text-[#0F274A] shadow-inner outline-none transition placeholder:text-[#7C93B3] focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60";

const LABEL_CLASS = "block space-y-1.5";
const LABEL_TEXT_CLASS = "block text-xs font-black text-[#274F80]";
const INLINE_ERROR_CLASS = "mt-1.5 text-[11px] font-bold text-[#C21242]";
const ICON_BTN_CLASS =
  "flex min-h-11 min-w-11 items-center justify-center rounded-xl border-2 border-white/90 bg-white/85 text-[#274F80] shadow-xs transition hover:border-[#7DD3FC] hover:text-[#0077CC] focus-visible:ring-4 focus-visible:ring-[#43C6FF]/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35";

function fieldClass(hasError: boolean): string {
  return `${FIELD_CLASS} ${
    hasError
      ? "border-[#FF8EAA] focus:border-[#FF3366] focus:ring-[#FF3366]/20"
      : "border-white/90 focus:border-[#43C6FF] focus:ring-[#43C6FF]/25"
  }`;
}

function createRowId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${random}`.slice(0, MINI_ACTIVITY_LIMITS.idMax);
}

function defaultMatchingRows(): MatchingRow[] {
  return Array.from({ length: MINI_ACTIVITY_LIMITS.matching.minPairs }, () => ({
    id: createRowId("p"),
    leftEn: "",
    leftBn: "",
    rightEn: "",
    rightBn: "",
  }));
}

function defaultSequencingRows(): SequencingRow[] {
  return Array.from({ length: MINI_ACTIVITY_LIMITS.sequencing.minSteps }, () => ({
    id: createRowId("s"),
    en: "",
    bn: "",
  }));
}

function defaultLabelRows(): LabelRow[] {
  return Array.from({ length: MINI_ACTIVITY_LIMITS.labelPicture.minLabels }, () => ({
    id: createRowId("l"),
    en: "",
    bn: "",
  }));
}

function defaultHotspotRows(labels: LabelRow[]): HotspotRow[] {
  const defaultPositions: [string, string][] = [
    ["25", "30"],
    ["75", "70"],
  ];
  return labels.map((label, index) => ({
    id: createRowId("t"),
    labelId: label.id,
    x: defaultPositions[index]?.[0] ?? "50",
    y: defaultPositions[index]?.[1] ?? "50",
  }));
}

function buildInitialState(
  initialActivity: MiniActivityEditorProps["initialActivity"],
): InitialEditorState {
  const defaultLabels = defaultLabelRows();
  const base: InitialEditorState = {
    kind: initialActivity?.kind ?? "matching",
    titleEn: initialActivity?.titleEn ?? "",
    titleBn: initialActivity?.titleBn ?? "",
    matchingRows: defaultMatchingRows(),
    sequencingRows: defaultSequencingRows(),
    imagePath: "",
    labelRows: defaultLabels,
    hotspotRows: defaultHotspotRows(defaultLabels),
  };

  if (!initialActivity) return base;

  const parsed = parseMiniActivityPayload(initialActivity.kind, initialActivity.payload);
  if (!parsed.success) return base;

  switch (parsed.kind) {
    case "matching":
      return {
        ...base,
        matchingRows: parsed.data.pairs.map((pair) => ({
          id: pair.id,
          leftEn: pair.left.en,
          leftBn: pair.left.bn,
          rightEn: pair.right.en,
          rightBn: pair.right.bn,
        })),
      };
    case "sequencing":
      return {
        ...base,
        sequencingRows: parsed.data.steps.map((step) => ({
          id: step.id,
          en: step.text.en,
          bn: step.text.bn,
        })),
      };
    case "label_picture":
      return {
        ...base,
        imagePath: parsed.data.imagePath,
        labelRows: parsed.data.labels.map((label) => ({
          id: label.id,
          en: label.text.en,
          bn: label.text.bn,
        })),
        hotspotRows: parsed.data.targets.map((target) => ({
          id: target.id,
          labelId: target.labelId,
          x: String(target.xPercent),
          y: String(target.yPercent),
        })),
      };
  }
}

function parseNumberInput(value: string): number {
  const trimmed = value.trim();
  if (trimmed === "") return Number.NaN;
  return Number(trimmed);
}

function parsePreviewCoordinate(value: string): number | null {
  const parsed = parseNumberInput(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) return null;
  return parsed;
}

function KindIcon({ kind }: { kind: MiniActivityKind }) {
  if (kind === "matching") return <Puzzle aria-hidden className="size-4" />;
  if (kind === "sequencing") return <ListOrdered aria-hidden className="size-4" />;
  return <ImageIcon aria-hidden className="size-4" />;
}

export function MiniActivityEditor({
  missionId,
  initialActivity = null,
}: MiniActivityEditorProps) {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("MiniActivities");

  const [snapshot] = useState<InitialEditorState>(() => buildInitialState(initialActivity));

  const [kind, setKind] = useState<MiniActivityKind>(snapshot.kind);
  const [titleEn, setTitleEn] = useState(snapshot.titleEn);
  const [titleBn, setTitleBn] = useState(snapshot.titleBn);

  const [matchingRows, setMatchingRows] = useState<MatchingRow[]>(snapshot.matchingRows);
  const [sequencingRows, setSequencingRows] = useState<SequencingRow[]>(
    snapshot.sequencingRows,
  );

  const [imagePath, setImagePath] = useState(snapshot.imagePath);
  const [labelRows, setLabelRows] = useState<LabelRow[]>(snapshot.labelRows);
  const [hotspotRows, setHotspotRows] = useState<HotspotRow[]>(snapshot.hotspotRows);
  const [failedPreviewPath, setFailedPreviewPath] = useState<string | null>(null);

  const [savedId, setSavedId] = useState<string | null>(initialActivity?.id ?? null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [pendingMode, setPendingMode] = useState<"save" | "delete" | null>(null);
  const [isPending, startTransition] = useTransition();

  function num(value: number): string {
    return formatNumber(value, locale);
  }

  function markEdited(...keys: string[]) {
    setFeedback(null);
    setFieldErrors((prev) => {
      if (!keys.some((key) => key in prev)) return prev;
      const next = { ...prev };
      for (const key of keys) delete next[key];
      return next;
    });
  }

  function clearAllErrors() {
    setFeedback(null);
    setFieldErrors({});
  }

  /* ------------------------------ kind & titles ----------------------------- */

  function handleKindChange(next: MiniActivityKind) {
    if (isPending || next === kind) return;
    setKind(next);
    clearAllErrors();
  }

  /* -------------------------------- matching -------------------------------- */

  function updateMatchingRow(index: number, patch: Partial<MatchingRow>) {
    setMatchingRows((prev) =>
      prev.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)),
    );
    markEdited(`pair-${index}`, "matchingCount");
  }

  function addMatchingRow() {
    if (matchingRows.length >= MINI_ACTIVITY_LIMITS.matching.maxPairs) return;
    setMatchingRows((prev) => [
      ...prev,
      { id: createRowId("p"), leftEn: "", leftBn: "", rightEn: "", rightBn: "" },
    ]);
    markEdited("matchingCount");
  }

  function removeMatchingRow(index: number) {
    if (matchingRows.length <= MINI_ACTIVITY_LIMITS.matching.minPairs) return;
    setMatchingRows((prev) => prev.filter((_, rowIndex) => rowIndex !== index));
    clearAllErrors();
  }

  /* ------------------------------- sequencing ------------------------------- */

  function updateSequencingRow(index: number, patch: Partial<SequencingRow>) {
    setSequencingRows((prev) =>
      prev.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)),
    );
    markEdited(`step-${index}`, "stepsCount");
  }

  function addSequencingRow() {
    if (sequencingRows.length >= MINI_ACTIVITY_LIMITS.sequencing.maxSteps) return;
    setSequencingRows((prev) => [...prev, { id: createRowId("s"), en: "", bn: "" }]);
    markEdited("stepsCount");
  }

  function removeSequencingRow(index: number) {
    if (sequencingRows.length <= MINI_ACTIVITY_LIMITS.sequencing.minSteps) return;
    setSequencingRows((prev) => prev.filter((_, rowIndex) => rowIndex !== index));
    clearAllErrors();
  }

  function moveSequencingRow(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sequencingRows.length) return;
    setSequencingRows((prev) => {
      const next = [...prev];
      const item = next[index];
      if (!item) return prev;
      next.splice(index, 1);
      next.splice(targetIndex, 0, item);
      return next;
    });
    clearAllErrors();
  }

  /* ------------------------------ label picture ----------------------------- */

  function updateLabelRow(index: number, patch: Partial<LabelRow>) {
    setLabelRows((prev) =>
      prev.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)),
    );
    markEdited(`label-${index}`, "labelsCount");
  }

  function addLabelRow() {
    if (labelRows.length >= MINI_ACTIVITY_LIMITS.labelPicture.maxLabels) return;
    setLabelRows((prev) => [...prev, { id: createRowId("l"), en: "", bn: "" }]);
    markEdited("labelsCount");
  }

  function removeLabelRow(index: number) {
    if (labelRows.length <= MINI_ACTIVITY_LIMITS.labelPicture.minLabels) return;
    const removed = labelRows[index];
    setLabelRows((prev) => prev.filter((_, rowIndex) => rowIndex !== index));
    if (removed) {
      setHotspotRows((prev) =>
        prev.map((row) => (row.labelId === removed.id ? { ...row, labelId: "" } : row)),
      );
    }
    clearAllErrors();
  }

  function updateHotspotRow(index: number, patch: Partial<HotspotRow>) {
    setHotspotRows((prev) =>
      prev.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)),
    );
    markEdited(`hotspot-${index}`, "targetsCount");
  }

  function addHotspotRow() {
    if (hotspotRows.length >= MINI_ACTIVITY_LIMITS.labelPicture.maxTargets) return;
    const usedLabelIds = new Set(hotspotRows.map((row) => row.labelId));
    const unusedLabel = labelRows.find((label) => !usedLabelIds.has(label.id));
    setHotspotRows((prev) => [
      ...prev,
      {
        id: createRowId("t"),
        labelId: unusedLabel?.id ?? "",
        x: "50",
        y: "50",
      },
    ]);
    markEdited("targetsCount");
  }

  function removeHotspotRow(index: number) {
    if (hotspotRows.length <= MINI_ACTIVITY_LIMITS.labelPicture.minTargets) return;
    setHotspotRows((prev) => prev.filter((_, rowIndex) => rowIndex !== index));
    clearAllErrors();
  }

  /* -------------------------------- validation ------------------------------ */

  function buildRawPayload(): unknown {
    switch (kind) {
      case "matching":
        return {
          pairs: matchingRows.map((row) => ({
            id: row.id,
            left: { en: row.leftEn, bn: row.leftBn },
            right: { en: row.rightEn, bn: row.rightBn },
          })),
        };
      case "sequencing":
        return {
          steps: sequencingRows.map((row) => ({
            id: row.id,
            text: { en: row.en, bn: row.bn },
          })),
        };
      case "label_picture":
        return {
          imagePath,
          labels: labelRows.map((row) => ({
            id: row.id,
            text: { en: row.en, bn: row.bn },
          })),
          targets: hotspotRows.map((row) => ({
            id: row.id,
            labelId: row.labelId,
            xPercent: parseNumberInput(row.x),
            yPercent: parseNumberInput(row.y),
          })),
        };
    }
  }

  function validate(): { ok: true; payload: MiniActivityPayload } | { ok: false } {
    const errors: Record<string, string> = {};

    const trimmedTitleEn = titleEn.trim();
    const trimmedTitleBn = titleBn.trim();
    if (!trimmedTitleEn) {
      errors.titleEn = t("editor.errors.titleFieldRequired");
    } else if (trimmedTitleEn.length > MINI_ACTIVITY_LIMITS.titleMax) {
      errors.titleEn = t("editor.errors.titleTooLong");
    }
    if (!trimmedTitleBn) {
      errors.titleBn = t("editor.errors.titleFieldRequired");
    } else if (trimmedTitleBn.length > MINI_ACTIVITY_LIMITS.titleMax) {
      errors.titleBn = t("editor.errors.titleTooLong");
    }

    const parsed = parseMiniActivityPayload(kind, buildRawPayload());
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const path = issue.path;
        const root = typeof path[0] === "string" ? path[0] : "";
        const index = typeof path[1] === "number" ? path[1] : null;
        const field = typeof path[2] === "string" ? path[2] : "";
        const message = issue.message;

        if (kind === "matching" && root === "pairs") {
          if (index === null) {
            errors.matchingCount ??= t("editor.errors.pairsCount", {
              min: num(MINI_ACTIVITY_LIMITS.matching.minPairs),
              max: num(MINI_ACTIVITY_LIMITS.matching.maxPairs),
            });
            continue;
          }
          const rowNumber = num(index + 1);
          const key = `pair-${index}`;
          if (message === "duplicateId") {
            errors[key] ??= t("editor.errors.duplicateId", { number: rowNumber });
          } else if (message === "invalidId") {
            errors[key] ??= t("editor.errors.invalidId", { number: rowNumber });
          } else if (message === "required") {
            errors[key] ??= t("editor.errors.pairTextRequired", { number: rowNumber });
          } else if (message === "tooLong") {
            errors[key] ??= t("editor.errors.textTooLong", { number: rowNumber });
          } else if (message === "duplicateText") {
            errors[key] ??= t("editor.errors.duplicateText", { number: rowNumber });
          } else {
            errors.form ??= t("editor.errors.invalidPayload");
          }
          continue;
        }

        if (kind === "sequencing" && root === "steps") {
          if (index === null) {
            errors.stepsCount ??= t("editor.errors.stepsCount", {
              min: num(MINI_ACTIVITY_LIMITS.sequencing.minSteps),
              max: num(MINI_ACTIVITY_LIMITS.sequencing.maxSteps),
            });
            continue;
          }
          const rowNumber = num(index + 1);
          const key = `step-${index}`;
          if (message === "duplicateId") {
            errors[key] ??= t("editor.errors.duplicateId", { number: rowNumber });
          } else if (message === "invalidId") {
            errors[key] ??= t("editor.errors.invalidId", { number: rowNumber });
          } else if (message === "required") {
            errors[key] ??= t("editor.errors.stepTextRequired", { number: rowNumber });
          } else if (message === "tooLong") {
            errors[key] ??= t("editor.errors.textTooLong", { number: rowNumber });
          } else if (message === "duplicateText") {
            errors[key] ??= t("editor.errors.duplicateText", { number: rowNumber });
          } else {
            errors.form ??= t("editor.errors.invalidPayload");
          }
          continue;
        }

        if (kind === "label_picture" && root === "imagePath") {
          errors.imagePath ??= t("editor.errors.invalidImagePath");
          continue;
        }

        if (kind === "label_picture" && root === "labels") {
          if (index === null) {
            errors.labelsCount ??= t("editor.errors.labelsCount", {
              min: num(MINI_ACTIVITY_LIMITS.labelPicture.minLabels),
              max: num(MINI_ACTIVITY_LIMITS.labelPicture.maxLabels),
            });
            continue;
          }
          const rowNumber = num(index + 1);
          const key = `label-${index}`;
          if (message === "duplicateId") {
            errors[key] ??= t("editor.errors.duplicateId", { number: rowNumber });
          } else if (message === "invalidId") {
            errors[key] ??= t("editor.errors.invalidId", { number: rowNumber });
          } else if (message === "required") {
            errors[key] ??= t("editor.errors.labelTextRequired", { number: rowNumber });
          } else if (message === "tooLong") {
            errors[key] ??= t("editor.errors.textTooLong", { number: rowNumber });
          } else if (message === "duplicateText") {
            errors[key] ??= t("editor.errors.duplicateText", { number: rowNumber });
          } else if (message === "unusedLabel") {
            errors[key] ??= t("editor.errors.unusedLabel", { number: rowNumber });
          } else {
            errors.form ??= t("editor.errors.invalidPayload");
          }
          continue;
        }

        if (kind === "label_picture" && root === "targets") {
          if (index === null) {
            if (message === "countMismatch") {
              errors.targetsCount ??= t("editor.errors.countMismatch", {
                labels: num(labelRows.length),
                hotspots: num(hotspotRows.length),
              });
            } else {
              errors.targetsCount ??= t("editor.errors.hotspotsCount", {
                min: num(MINI_ACTIVITY_LIMITS.labelPicture.minTargets),
                max: num(MINI_ACTIVITY_LIMITS.labelPicture.maxTargets),
              });
            }
            continue;
          }
          const rowNumber = num(index + 1);
          const key = `hotspot-${index}`;
          if (field === "xPercent" || field === "yPercent") {
            errors[key] ??= t("editor.errors.coordinates");
          } else if (message === "duplicateId") {
            errors[key] ??= t("editor.errors.duplicateId", { number: rowNumber });
          } else if (message === "invalidId") {
            errors[key] ??= t("editor.errors.invalidId", { number: rowNumber });
          } else if (message === "required") {
            errors[key] ??= t("editor.errors.unassignedHotspot", { number: rowNumber });
          } else if (message === "unknownLabel") {
            errors[key] ??= t("editor.errors.unknownLabel", { number: rowNumber });
          } else if (message === "duplicateLabel") {
            errors[key] ??= t("editor.errors.duplicateLabel", { number: rowNumber });
          } else {
            errors.form ??= t("editor.errors.invalidPayload");
          }
          continue;
        }

        errors.form ??= t("editor.errors.invalidPayload");
      }
    }

    if (Object.keys(errors).length > 0 || !parsed.success) {
      setFieldErrors(errors);
      setFeedback({ kind: "error", text: t("editor.errors.fixFields") });
      return { ok: false };
    }

    return { ok: true, payload: parsed.data };
  }

  /* --------------------------------- actions -------------------------------- */

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    const validated = validate();
    if (!validated.ok) return;

    const payload = validated.payload;
    const nextTitleEn = titleEn.trim();
    const nextTitleBn = titleBn.trim();
    setFieldErrors({});
    setFeedback(null);

    startTransition(async () => {
      setPendingMode("save");
      try {
        const res = await saveMissionMiniActivity({
          missionId,
          kind,
          titleEn: nextTitleEn,
          titleBn: nextTitleBn,
          payload,
        });
        if (!res.ok) {
          setFeedback({
            kind: "error",
            text: t(`editor.errors.${res.error}`),
          });
          return;
        }
        setSavedId(res.id);
        setFeedback({ kind: "success", text: t("editor.saved") });
        router.refresh();
      } catch (error) {
        console.error("Mini-activity save failed:", error);
        setFeedback({ kind: "error", text: t("editor.errors.unknown") });
      } finally {
        setPendingMode(null);
      }
    });
  }

  function handleDelete() {
    if (isPending || !savedId) return;
    if (!window.confirm(t("editor.confirmDelete"))) return;
    const activityId = savedId;
    setFeedback(null);

    startTransition(async () => {
      setPendingMode("delete");
      try {
        const res = await deleteMissionMiniActivity(activityId);
        if (!res.ok) {
          setFeedback({
            kind: "error",
            text: t(`editor.errors.${res.error}`),
          });
          return;
        }
        setSavedId(null);
        setFeedback({ kind: "success", text: t("editor.deleted") });
        router.refresh();
      } catch (error) {
        console.error("Mini-activity delete failed:", error);
        setFeedback({ kind: "error", text: t("editor.errors.unknown") });
      } finally {
        setPendingMode(null);
      }
    });
  }

  /* --------------------------------- derived -------------------------------- */

  const titleEnError = fieldErrors.titleEn;
  const titleBnError = fieldErrors.titleBn;

  const trimmedImagePath = imagePath.trim();
  const previewPathValid = isValidMiniActivityImagePath(trimmedImagePath);
  const showPreviewImage = previewPathValid && failedPreviewPath !== trimmedImagePath;

  const matchingCountError = fieldErrors.matchingCount;
  const stepsCountError = fieldErrors.stepsCount;
  const imagePathError = fieldErrors.imagePath;
  const labelsCountError = fieldErrors.labelsCount;
  const targetsCountError = fieldErrors.targetsCount;
  const formError = fieldErrors.form;

  return (
    <section className="rbx-panel rounded-3xl p-4 sm:p-6">
      <header className="flex items-start gap-3">
        <span className="rbx-btn-purple flex size-10 shrink-0 items-center justify-center rounded-2xl">
          <Sparkles aria-hidden className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-black text-[#0F274A] sm:text-lg">
            {t("editor.heading")}
          </h2>
          <p className="mt-0.5 text-xs font-semibold text-[#47648A]">
            {t("editor.subtitle")}
          </p>
        </div>
      </header>

      {feedback ? (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          aria-live={feedback.kind === "error" ? "assertive" : "polite"}
          className={`mt-4 flex items-center gap-2 rounded-2xl border-2 px-4 py-3 text-xs font-black ${
            feedback.kind === "error"
              ? "border-[#FFADC3] bg-[#FFF0F4] text-[#C21242]"
              : "border-[#86F7C7] bg-[#E6FAF2] text-[#007547]"
          }`}
        >
          {feedback.kind === "error" ? (
            <AlertCircle aria-hidden className="size-4 shrink-0" />
          ) : (
            <CheckCircle2 aria-hidden className="size-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
        <fieldset disabled={isPending} className="min-w-0 space-y-5">
          <legend className="sr-only">{t("editor.heading")}</legend>

          {/* Kind selector */}
          <div>
            <p className={LABEL_TEXT_CLASS}>{t("editor.kindLabel")}</p>
            <div
              role="group"
              aria-label={t("editor.kindLabel")}
              className="mt-2 grid gap-2 sm:grid-cols-3"
            >
              {MINI_ACTIVITY_KINDS.map((option) => {
                const selected = kind === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleKindChange(option)}
                    className={`flex min-h-12 items-center gap-2 rounded-2xl border-2 px-3.5 py-2.5 text-left text-xs font-black transition active:translate-y-0.5 focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none sm:text-sm ${
                      selected
                        ? "border-[#00A2FF] bg-[#E8F6FF] text-[#0062B0] shadow-[0_6px_16px_-6px_rgba(0,162,255,0.45)]"
                        : "border-white/90 bg-white/80 text-[#274F80] shadow-xs hover:border-[#7DD3FC]"
                    }`}
                  >
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-xl ${
                        selected ? "bg-[#00A2FF] text-white" : "bg-[#E6F2FE] text-[#0077CC]"
                      }`}
                    >
                      <KindIcon kind={option} />
                    </span>
                    <span className="min-w-0">{t(`editor.kinds.${option}`)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Titles */}
          <div className="rounded-2xl border border-white/90 bg-white/50 p-3 sm:p-4">
            <h3 className="text-sm font-black text-[#0F274A]">{t("editor.titleSection")}</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className={LABEL_CLASS}>
                <span className={LABEL_TEXT_CLASS}>{t("editor.titleEnLabel")}</span>
                <input
                  type="text"
                  value={titleEn}
                  maxLength={MINI_ACTIVITY_LIMITS.titleMax}
                  placeholder={t("editor.titleEnPlaceholder")}
                  aria-invalid={titleEnError ? true : undefined}
                  aria-describedby={titleEnError ? "mini-activity-title-en-error" : undefined}
                  onChange={(event) => {
                    setTitleEn(event.target.value);
                    markEdited("titleEn");
                  }}
                  className={fieldClass(Boolean(titleEnError))}
                />
                {titleEnError ? (
                  <span id="mini-activity-title-en-error" className={INLINE_ERROR_CLASS}>
                    {titleEnError}
                  </span>
                ) : null}
              </label>
              <label className={LABEL_CLASS}>
                <span className={LABEL_TEXT_CLASS}>{t("editor.titleBnLabel")}</span>
                <input
                  type="text"
                  value={titleBn}
                  maxLength={MINI_ACTIVITY_LIMITS.titleMax}
                  placeholder={t("editor.titleBnPlaceholder")}
                  aria-invalid={titleBnError ? true : undefined}
                  aria-describedby={titleBnError ? "mini-activity-title-bn-error" : undefined}
                  onChange={(event) => {
                    setTitleBn(event.target.value);
                    markEdited("titleBn");
                  }}
                  className={fieldClass(Boolean(titleBnError))}
                />
                {titleBnError ? (
                  <span id="mini-activity-title-bn-error" className={INLINE_ERROR_CLASS}>
                    {titleBnError}
                  </span>
                ) : null}
              </label>
            </div>
          </div>

          {formError ? (
            <p
              role="alert"
              className="rounded-2xl border border-[#FFADC3] bg-[#FFF0F4] px-4 py-2.5 text-xs font-bold text-[#C21242]"
            >
              {formError}
            </p>
          ) : null}

          {/* ------------------------------- Matching ------------------------------ */}
          {kind === "matching" ? (
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-black text-[#0F274A]">
                  {t("editor.matching.heading")}
                </h3>
                <p className="mt-0.5 text-xs font-semibold text-[#47648A]">
                  {t("editor.matching.help")}
                </p>
              </div>

              {matchingCountError ? (
                <p
                  role="alert"
                  className="rounded-2xl border border-[#FFADC3] bg-[#FFF0F4] px-4 py-2.5 text-xs font-bold text-[#C21242]"
                >
                  {matchingCountError}
                </p>
              ) : null}

              <div className="space-y-2.5">
                {matchingRows.map((row, index) => {
                  const rowNumber = num(index + 1);
                  const rowError = fieldErrors[`pair-${index}`];
                  const canRemove =
                    matchingRows.length > MINI_ACTIVITY_LIMITS.matching.minPairs;
                  return (
                    <div
                      key={row.id}
                      className="rounded-2xl border border-white/90 bg-white/60 p-3 shadow-xs sm:p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-black text-[#0077CC]">
                          {t("editor.matching.pairLabel", { number: rowNumber })}
                        </p>
                        <button
                          type="button"
                          disabled={!canRemove || isPending}
                          aria-label={t("editor.matching.removePair", {
                            number: rowNumber,
                          })}
                          title={t("editor.remove")}
                          onClick={() => removeMatchingRow(index)}
                          className={`${ICON_BTN_CLASS} hover:border-[#FFADC3] hover:text-[#C21242]`}
                        >
                          <Trash2 aria-hidden className="size-4" />
                        </button>
                      </div>

                      <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                        <label className={LABEL_CLASS}>
                          <span className={LABEL_TEXT_CLASS}>
                            {t("editor.matching.leftEn")}
                          </span>
                          <input
                            type="text"
                            value={row.leftEn}
                            maxLength={MINI_ACTIVITY_LIMITS.matching.textMax}
                            placeholder={t("editor.matching.leftEnPlaceholder")}
                            onChange={(event) =>
                              updateMatchingRow(index, { leftEn: event.target.value })
                            }
                            className={fieldClass(Boolean(rowError))}
                          />
                        </label>
                        <label className={LABEL_CLASS}>
                          <span className={LABEL_TEXT_CLASS}>
                            {t("editor.matching.leftBn")}
                          </span>
                          <input
                            type="text"
                            value={row.leftBn}
                            maxLength={MINI_ACTIVITY_LIMITS.matching.textMax}
                            placeholder={t("editor.matching.leftBnPlaceholder")}
                            onChange={(event) =>
                              updateMatchingRow(index, { leftBn: event.target.value })
                            }
                            className={fieldClass(Boolean(rowError))}
                          />
                        </label>
                        <label className={LABEL_CLASS}>
                          <span className={LABEL_TEXT_CLASS}>
                            {t("editor.matching.rightEn")}
                          </span>
                          <input
                            type="text"
                            value={row.rightEn}
                            maxLength={MINI_ACTIVITY_LIMITS.matching.textMax}
                            placeholder={t("editor.matching.rightEnPlaceholder")}
                            onChange={(event) =>
                              updateMatchingRow(index, { rightEn: event.target.value })
                            }
                            className={fieldClass(Boolean(rowError))}
                          />
                        </label>
                        <label className={LABEL_CLASS}>
                          <span className={LABEL_TEXT_CLASS}>
                            {t("editor.matching.rightBn")}
                          </span>
                          <input
                            type="text"
                            value={row.rightBn}
                            maxLength={MINI_ACTIVITY_LIMITS.matching.textMax}
                            placeholder={t("editor.matching.rightBnPlaceholder")}
                            onChange={(event) =>
                              updateMatchingRow(index, { rightBn: event.target.value })
                            }
                            className={fieldClass(Boolean(rowError))}
                          />
                        </label>
                      </div>

                      {rowError ? (
                        <p role="alert" className={INLINE_ERROR_CLASS}>
                          {rowError}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={
                    isPending ||
                    matchingRows.length >= MINI_ACTIVITY_LIMITS.matching.maxPairs
                  }
                  onClick={addMatchingRow}
                  className="rbx-btn-white inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus aria-hidden className="size-4" />
                  {t("editor.matching.addPair")}
                </button>
                {matchingRows.length >= MINI_ACTIVITY_LIMITS.matching.maxPairs ? (
                  <span className="text-[11px] font-bold text-[#47648A]">
                    {t("editor.matching.limitReached", {
                      max: num(MINI_ACTIVITY_LIMITS.matching.maxPairs),
                    })}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* ------------------------------ Sequencing ----------------------------- */}
          {kind === "sequencing" ? (
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-black text-[#0F274A]">
                  {t("editor.sequencing.heading")}
                </h3>
                <p className="mt-0.5 text-xs font-semibold text-[#47648A]">
                  {t("editor.sequencing.help")}
                </p>
              </div>

              {stepsCountError ? (
                <p
                  role="alert"
                  className="rounded-2xl border border-[#FFADC3] bg-[#FFF0F4] px-4 py-2.5 text-xs font-bold text-[#C21242]"
                >
                  {stepsCountError}
                </p>
              ) : null}

              <ol className="space-y-2.5">
                {sequencingRows.map((row, index) => {
                  const rowNumber = num(index + 1);
                  const rowError = fieldErrors[`step-${index}`];
                  const canRemove =
                    sequencingRows.length > MINI_ACTIVITY_LIMITS.sequencing.minSteps;
                  return (
                    <li
                      key={row.id}
                      className="rounded-2xl border border-white/90 bg-white/60 p-3 shadow-xs sm:p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#E6F2FE] text-xs font-black text-[#0077CC]">
                            {rowNumber}
                          </span>
                          <span className="text-xs font-black text-[#0077CC]">
                            {t("editor.sequencing.stepLabel", { number: rowNumber })}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isPending || index === 0}
                            aria-label={t("editor.sequencing.moveUp", {
                              number: rowNumber,
                            })}
                            onClick={() => moveSequencingRow(index, -1)}
                            className={ICON_BTN_CLASS}
                          >
                            <ArrowUp aria-hidden className="size-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isPending || index === sequencingRows.length - 1}
                            aria-label={t("editor.sequencing.moveDown", {
                              number: rowNumber,
                            })}
                            onClick={() => moveSequencingRow(index, 1)}
                            className={ICON_BTN_CLASS}
                          >
                            <ArrowDown aria-hidden className="size-4" />
                          </button>
                          <button
                            type="button"
                            disabled={!canRemove || isPending}
                            aria-label={t("editor.sequencing.removeStep", {
                              number: rowNumber,
                            })}
                            title={t("editor.remove")}
                            onClick={() => removeSequencingRow(index)}
                            className={`${ICON_BTN_CLASS} hover:border-[#FFADC3] hover:text-[#C21242]`}
                          >
                            <Trash2 aria-hidden className="size-4" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                        <label className={LABEL_CLASS}>
                          <span className={LABEL_TEXT_CLASS}>
                            {t("editor.sequencing.stepEn")}
                          </span>
                          <input
                            type="text"
                            value={row.en}
                            maxLength={MINI_ACTIVITY_LIMITS.sequencing.textMax}
                            placeholder={t("editor.sequencing.stepEnPlaceholder")}
                            onChange={(event) =>
                              updateSequencingRow(index, { en: event.target.value })
                            }
                            className={fieldClass(Boolean(rowError))}
                          />
                        </label>
                        <label className={LABEL_CLASS}>
                          <span className={LABEL_TEXT_CLASS}>
                            {t("editor.sequencing.stepBn")}
                          </span>
                          <input
                            type="text"
                            value={row.bn}
                            maxLength={MINI_ACTIVITY_LIMITS.sequencing.textMax}
                            placeholder={t("editor.sequencing.stepBnPlaceholder")}
                            onChange={(event) =>
                              updateSequencingRow(index, { bn: event.target.value })
                            }
                            className={fieldClass(Boolean(rowError))}
                          />
                        </label>
                      </div>

                      {rowError ? (
                        <p role="alert" className={INLINE_ERROR_CLASS}>
                          {rowError}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ol>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={
                    isPending ||
                    sequencingRows.length >= MINI_ACTIVITY_LIMITS.sequencing.maxSteps
                  }
                  onClick={addSequencingRow}
                  className="rbx-btn-white inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus aria-hidden className="size-4" />
                  {t("editor.sequencing.addStep")}
                </button>
                {sequencingRows.length >= MINI_ACTIVITY_LIMITS.sequencing.maxSteps ? (
                  <span className="text-[11px] font-bold text-[#47648A]">
                    {t("editor.sequencing.limitReached", {
                      max: num(MINI_ACTIVITY_LIMITS.sequencing.maxSteps),
                    })}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* ----------------------------- Label picture --------------------------- */}
          {kind === "label_picture" ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-black text-[#0F274A]">
                  {t("editor.labelPicture.heading")}
                </h3>
                <p className="mt-0.5 text-xs font-semibold text-[#47648A]">
                  {t("editor.labelPicture.help")}
                </p>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-2">
                  <label className={LABEL_CLASS}>
                    <span className={LABEL_TEXT_CLASS}>
                      {t("editor.labelPicture.imagePathLabel")}
                    </span>
                    <input
                      type="text"
                      value={imagePath}
                      placeholder={t("editor.labelPicture.imagePathPlaceholder")}
                      aria-invalid={imagePathError ? true : undefined}
                      aria-describedby={
                        imagePathError ? "mini-activity-image-path-error" : undefined
                      }
                      onChange={(event) => {
                        setImagePath(event.target.value);
                        markEdited("imagePath");
                      }}
                      className={fieldClass(Boolean(imagePathError))}
                    />
                  </label>
                  {imagePathError ? (
                    <p
                      id="mini-activity-image-path-error"
                      role="alert"
                      className={INLINE_ERROR_CLASS}
                    >
                      {imagePathError}
                    </p>
                  ) : null}
                  <p className="text-[11px] font-semibold text-[#47648A]">
                    {t("editor.labelPicture.moveHint")}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className={LABEL_TEXT_CLASS}>
                    {t("editor.labelPicture.imagePreviewAlt")}
                  </p>
                  <div className="relative overflow-hidden rounded-2xl border-2 border-white/90 bg-white/60 shadow-inner">
                    {showPreviewImage ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element -- validated same-origin public path */}
                        <img
                          src={trimmedImagePath}
                          alt={t("editor.labelPicture.imagePreviewAlt")}
                          onError={() => setFailedPreviewPath(trimmedImagePath)}
                          className="block h-auto max-h-64 w-full object-contain"
                        />
                        {hotspotRows.map((row, index) => {
                          const x = parsePreviewCoordinate(row.x);
                          const y = parsePreviewCoordinate(row.y);
                          if (x === null || y === null) return null;
                          return (
                            <span
                              key={row.id}
                              aria-hidden
                              style={{ left: `${x}%`, top: `${y}%` }}
                              className="pointer-events-none absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#00A2FF] text-[11px] font-black text-white shadow-md"
                            >
                              {num(index + 1)}
                            </span>
                          );
                        })}
                      </>
                    ) : (
                      <div className="flex min-h-36 flex-col items-center justify-center gap-2 px-4 py-6 text-center text-xs font-bold text-[#47648A]">
                        <ImageOff aria-hidden className="size-5 text-[#7C93B3]" />
                        <span>{t("editor.labelPicture.imagePreviewFallback")}</span>
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] font-semibold text-[#47648A]">
                    {t("editor.labelPicture.imagePreviewNote")}
                  </p>
                </div>
              </div>

              {/* Labels */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-black text-[#0F274A]">
                    {t("editor.labelPicture.labelsHeading")}
                  </h4>
                  {labelsCountError ? (
                    <p role="alert" className="text-[11px] font-bold text-[#C21242]">
                      {labelsCountError}
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {labelRows.map((row, index) => {
                    const rowNumber = num(index + 1);
                    const rowError = fieldErrors[`label-${index}`];
                    const canRemove =
                      labelRows.length > MINI_ACTIVITY_LIMITS.labelPicture.minLabels;
                    return (
                      <div
                        key={row.id}
                        className="rounded-2xl border border-white/90 bg-white/60 p-3 shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-black text-[#0077CC]">
                            {t("editor.labelPicture.labelLabel", { number: rowNumber })}
                          </p>
                          <button
                            type="button"
                            disabled={!canRemove || isPending}
                            aria-label={t("editor.labelPicture.removeLabel", {
                              number: rowNumber,
                            })}
                            title={t("editor.remove")}
                            onClick={() => removeLabelRow(index)}
                            className={`${ICON_BTN_CLASS} hover:border-[#FFADC3] hover:text-[#C21242]`}
                          >
                            <Trash2 aria-hidden className="size-4" />
                          </button>
                        </div>
                        <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                          <label className={LABEL_CLASS}>
                            <span className={LABEL_TEXT_CLASS}>
                              {t("editor.labelPicture.labelEn")}
                            </span>
                            <input
                              type="text"
                              value={row.en}
                              maxLength={MINI_ACTIVITY_LIMITS.labelPicture.labelTextMax}
                              placeholder={t("editor.labelPicture.labelEnPlaceholder")}
                              onChange={(event) =>
                                updateLabelRow(index, { en: event.target.value })
                              }
                              className={fieldClass(Boolean(rowError))}
                            />
                          </label>
                          <label className={LABEL_CLASS}>
                            <span className={LABEL_TEXT_CLASS}>
                              {t("editor.labelPicture.labelBn")}
                            </span>
                            <input
                              type="text"
                              value={row.bn}
                              maxLength={MINI_ACTIVITY_LIMITS.labelPicture.labelTextMax}
                              placeholder={t("editor.labelPicture.labelBnPlaceholder")}
                              onChange={(event) =>
                                updateLabelRow(index, { bn: event.target.value })
                              }
                              className={fieldClass(Boolean(rowError))}
                            />
                          </label>
                        </div>
                        {rowError ? (
                          <p role="alert" className={INLINE_ERROR_CLASS}>
                            {rowError}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={
                      isPending ||
                      labelRows.length >= MINI_ACTIVITY_LIMITS.labelPicture.maxLabels
                    }
                    onClick={addLabelRow}
                    className="rbx-btn-white inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus aria-hidden className="size-4" />
                    {t("editor.labelPicture.addLabel")}
                  </button>
                  {labelRows.length >= MINI_ACTIVITY_LIMITS.labelPicture.maxLabels ? (
                    <span className="text-[11px] font-bold text-[#47648A]">
                      {t("editor.labelPicture.limitReached", {
                        max: num(MINI_ACTIVITY_LIMITS.labelPicture.maxLabels),
                      })}
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Hotspots */}
              <div className="space-y-2.5 border-t border-white/80 pt-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-black text-[#0F274A]">
                    {t("editor.labelPicture.hotspotsHeading")}
                  </h4>
                  <span className="text-[11px] font-semibold text-[#47648A]">
                    {t("editor.labelPicture.oneToOneNote")}
                  </span>
                </div>

                {targetsCountError ? (
                  <p
                    role="alert"
                    className="rounded-2xl border border-[#FFADC3] bg-[#FFF0F4] px-4 py-2.5 text-xs font-bold text-[#C21242]"
                  >
                    {targetsCountError}
                  </p>
                ) : null}

                <div className="space-y-2.5">
                  {hotspotRows.map((row, index) => {
                    const rowNumber = num(index + 1);
                    const rowError = fieldErrors[`hotspot-${index}`];
                    const canRemove =
                      hotspotRows.length > MINI_ACTIVITY_LIMITS.labelPicture.minTargets;
                    return (
                      <div
                        key={row.id}
                        className="rounded-2xl border border-white/90 bg-white/60 p-3 shadow-xs sm:p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-black text-[#0077CC]">
                            {t("editor.labelPicture.hotspotLabel", {
                              number: rowNumber,
                            })}
                          </p>
                          <button
                            type="button"
                            disabled={!canRemove || isPending}
                            aria-label={t("editor.labelPicture.removeHotspot", {
                              number: rowNumber,
                            })}
                            title={t("editor.remove")}
                            onClick={() => removeHotspotRow(index)}
                            className={`${ICON_BTN_CLASS} hover:border-[#FFADC3] hover:text-[#C21242]`}
                          >
                            <Trash2 aria-hidden className="size-4" />
                          </button>
                        </div>

                        <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          <label className={LABEL_CLASS}>
                            <span className={LABEL_TEXT_CLASS}>
                              {t("editor.labelPicture.xPercent")}
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              max={100}
                              step="any"
                              value={row.x}
                              onChange={(event) =>
                                updateHotspotRow(index, { x: event.target.value })
                              }
                              className={fieldClass(Boolean(rowError))}
                            />
                          </label>
                          <label className={LABEL_CLASS}>
                            <span className={LABEL_TEXT_CLASS}>
                              {t("editor.labelPicture.yPercent")}
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              max={100}
                              step="any"
                              value={row.y}
                              onChange={(event) =>
                                updateHotspotRow(index, { y: event.target.value })
                              }
                              className={fieldClass(Boolean(rowError))}
                            />
                          </label>
                          <label className={`${LABEL_CLASS} col-span-2`}>
                            <span className={LABEL_TEXT_CLASS}>
                              {t("editor.labelPicture.assignLabel")}
                            </span>
                            <select
                              value={row.labelId}
                              onChange={(event) =>
                                updateHotspotRow(index, { labelId: event.target.value })
                              }
                              className={fieldClass(Boolean(rowError))}
                            >
                              <option value="">
                                {t("editor.labelPicture.unassigned")}
                              </option>
                              {labelRows.map((label, labelIndex) => {
                                const labelText =
                                  label.en.trim() ||
                                  label.bn.trim() ||
                                  t("editor.labelPicture.labelLabel", {
                                    number: num(labelIndex + 1),
                                  });
                                return (
                                  <option key={label.id} value={label.id}>
                                    {labelText}
                                  </option>
                                );
                              })}
                            </select>
                          </label>
                        </div>

                        {rowError ? (
                          <p role="alert" className={INLINE_ERROR_CLASS}>
                            {rowError}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={
                      isPending ||
                      hotspotRows.length >= MINI_ACTIVITY_LIMITS.labelPicture.maxTargets
                    }
                    onClick={addHotspotRow}
                    className="rbx-btn-white inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus aria-hidden className="size-4" />
                    {t("editor.labelPicture.addHotspot")}
                  </button>
                  {hotspotRows.length >= MINI_ACTIVITY_LIMITS.labelPicture.maxTargets ? (
                    <span className="text-[11px] font-bold text-[#47648A]">
                      {t("editor.labelPicture.hotspotsLimitReached", {
                        max: num(MINI_ACTIVITY_LIMITS.labelPicture.maxTargets),
                      })}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
        </fieldset>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3 border-t border-white/80 pt-4">
          <button
            type="submit"
            disabled={isPending}
            className="rbx-btn-play inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-black uppercase focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
          >
            <Save aria-hidden className="size-4" />
            {pendingMode === "save"
              ? t("editor.buttons.saving")
              : t("editor.buttons.save")}
          </button>
          {savedId ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleDelete}
              className="rbx-btn-red inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-black uppercase focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              <Trash2 aria-hidden className="size-4" />
              {pendingMode === "delete"
                ? t("editor.buttons.deleting")
                : t("editor.buttons.delete")}
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
