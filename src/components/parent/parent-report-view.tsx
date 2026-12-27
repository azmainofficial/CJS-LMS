import Link from "next/link";
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Circle,
  ExternalLink,
  GraduationCap,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import { PrintReportButton } from "@/components/parent/print-button";
import type { AppLocale } from "@/i18n/config";
import { formatDate, formatNumber, pick } from "@/lib/i18n";
import { progressToNextLevel } from "@/lib/levels";
import type { AvatarConfig } from "@/lib/validation/avatar";

export interface ParentReportChapter {
  missionId: string;
  titleEn: string;
  titleBn: string;
  position: number;
  completed: boolean;
  completedAt: string | null;
}

export interface ParentReportQuiz {
  quizId: string;
  titleEn: string;
  titleBn: string;
  bestScorePercent: number | null;
  latestScorePercent: number | null;
  passed: boolean;
  attemptsCount: number;
}

export interface ParentReportFeedback {
  submissionId: string;
  missionTitleEn: string;
  missionTitleBn: string;
  marks: number | null;
  feedback: string | null;
  reviewedAt: string | null;
}

export interface ParentReportBadge {
  id: string;
  titleEn: string;
  titleBn: string;
  iconKey: string;
  awardedAt: string;
}

export interface ParentReportCertificate {
  id: string;
  serial: string;
  issuedAt: string;
}

export interface ParentReportData {
  student: {
    displayName: string;
    name: string | null;
    xp: number;
    avatar: AvatarConfig | null;
  };
  batchName: string;
  course: {
    titleEn: string;
    titleBn: string;
  };
  chapters: ParentReportChapter[];
  quizzes: ParentReportQuiz[];
  feedback: ParentReportFeedback[];
  attendance: {
    present: number;
    total: number;
  };
  badges: ParentReportBadge[];
  certificates: ParentReportCertificate[];
  generatedAt: string;
  expiresAt: string;
}

function formatIso(value: string, locale: AppLocale): string {
  return formatDate(new Date(value), locale);
}

const PRINT_CSS = `
@media print {
  header { display: none !important; }
  .report-no-print { display: none !important; }
  body { background: #ffffff !important; }
  .report-card {
    box-shadow: none !important;
    border-color: #d7e2f2 !important;
    break-inside: avoid;
  }
}
`;

/**
 * Read-only bilingual parent progress report (v2.2). Rendered without login
 * from a scoped `(studentId, batchId)` parent-report link. Deliberately shows
 * no leaderboard rank, no other students/batches, no emails and no submission
 * photos/videos.
 */
export async function ParentReportView({ report }: { report: ParentReportData }) {
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("ParentReport");

  const { student, course, chapters, quizzes, feedback, attendance, badges, certificates } =
    report;

  const studentName = student.displayName.trim() || student.name?.trim() || t("studentFallback");
  const courseTitle = pick(locale, { en: course.titleEn, bn: course.titleBn });
  const level = progressToNextLevel(student.xp);
  const xpToNext = Math.max(0, level.next - student.xp);
  const completedChapters = chapters.filter((chapter) => chapter.completed).length;
  const progressPercent =
    chapters.length === 0 ? 0 : Math.round((completedChapters / chapters.length) * 100);
  const attendancePercent =
    attendance.total === 0
      ? null
      : Math.round((attendance.present / attendance.total) * 100);

  const num = (value: number) => formatNumber(value, locale);

  return (
    <div className="report-page mx-auto w-full max-w-4xl space-y-5 px-4 py-6 sm:py-8 print:max-w-none print:px-0 print:py-0">
      <style>{PRINT_CSS}</style>

      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F7FF] px-3 py-1 text-[11px] font-black tracking-wide text-[#0062B0] uppercase">
            <ShieldCheck aria-hidden className="size-3.5" />
            {t("reportBadge")}
          </span>
          <p className="mt-1.5 text-xs font-semibold text-muted-foreground">
            {t("generatedOn", { date: formatIso(report.generatedAt, locale) })}
          </p>
        </div>
        <PrintReportButton />
      </div>

      {/* Student hero */}
      <section className="report-card rbx-panel rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <AvatarRenderer avatar={student.avatar} size="xl" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-black tracking-tight text-[#0F274A] sm:text-3xl">
              {studentName}
            </h1>
            <p className="mt-1 text-sm font-semibold text-[#47648A]">
              {courseTitle}
              <span aria-hidden> · </span>
              {report.batchName}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-b from-[#FFD966] to-[#FBB03B] px-3 py-1 text-xs font-black text-[#5B3A00] shadow-sm">
                <Star aria-hidden className="size-3.5" />
                {t("levelLabel", { level: num(level.level) })}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6FAF2] px-3 py-1 text-xs font-black text-[#007547]">
                <Sparkles aria-hidden className="size-3.5" />
                {t("xpLabel", { xp: num(student.xp) })}
              </span>
            </div>

            <div className="mt-3 max-w-md">
              <div className="h-3 w-full overflow-hidden rounded-full bg-[#E8F1FB]">
                <div
                  className="rbx-xp-fill h-full rounded-full"
                  style={{ width: `${level.percent}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] font-semibold text-[#47648A]">
                {t("xpToNextLevel", { xp: num(xpToNext) })}
              </p>
            </div>
          </div>
        </div>
        <p className="mt-4 rounded-2xl bg-[#F4F8FF] px-3.5 py-2 text-[11px] font-semibold text-[#47648A]">
          {t("privateNote")}
        </p>
      </section>

      {/* Course progress */}
      <section className="report-card game-card-3d rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 text-lg font-black text-[#1B1F3B]">
            <BookOpen aria-hidden className="size-5 text-[#009B85]" />
            {t("courseProgressTitle")}
          </h2>
          <span className="rounded-full bg-[#E6FAF2] px-3 py-1 text-xs font-black text-[#007547]">
            {t("courseProgressPercent", { percent: num(progressPercent) })}
          </span>
        </div>

        {chapters.length === 0 ? (
          <p className="mt-3 text-sm font-medium text-[#525B7A]">{t("courseProgressNone")}</p>
        ) : (
          <>
            <p className="mt-1.5 text-sm font-semibold text-[#525B7A]">
              {t("courseProgressSummary", {
                completed: num(completedChapters),
                total: num(chapters.length),
              })}
            </p>
            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#E8F1FB]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#12BFA6] to-[#009B85]"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <ul className="mt-4 space-y-2">
              {chapters.map((chapter) => (
                <li
                  key={chapter.missionId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E3ECF9] bg-white px-3.5 py-2.5"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {chapter.completed ? (
                      <CheckCircle2
                        aria-hidden
                        className="size-5 shrink-0 text-[#009B85]"
                      />
                    ) : (
                      <Circle aria-hidden className="size-5 shrink-0 text-[#B8C7DC]" />
                    )}
                    <span className="min-w-0">
                      <span className="block text-sm font-black text-[#1B1F3B]">
                        {pick(locale, { en: chapter.titleEn, bn: chapter.titleBn })}
                      </span>
                      {chapter.completed && chapter.completedAt ? (
                        <span className="block text-[11px] font-semibold text-[#47648A]">
                          {t("chapterCompletedOn", {
                            date: formatIso(chapter.completedAt, locale),
                          })}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span
                    className={
                      chapter.completed
                        ? "rounded-full bg-[#E6FAF2] px-2.5 py-0.5 text-[11px] font-black text-[#007547]"
                        : "rounded-full bg-[#F1F5FB] px-2.5 py-0.5 text-[11px] font-black text-[#6B7C96]"
                    }
                  >
                    {chapter.completed ? t("chapterCompleted") : t("chapterNotCompleted")}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Quiz results */}
        <section className="report-card game-card-3d rounded-3xl p-5 sm:p-6">
          <h2 className="inline-flex items-center gap-2 text-lg font-black text-[#1B1F3B]">
            <Target aria-hidden className="size-5 text-[#7C2A90]" />
            {t("quizTitle")}
          </h2>

          {quizzes.length === 0 ? (
            <p className="mt-3 text-sm font-medium text-[#525B7A]">{t("quizEmpty")}</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {quizzes.map((quiz) => (
                <li
                  key={quiz.quizId}
                  className="rounded-2xl border border-[#E3ECF9] bg-white px-3.5 py-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 text-sm font-black text-[#1B1F3B]">
                      {pick(locale, { en: quiz.titleEn, bn: quiz.titleBn })}
                    </p>
                    {quiz.attemptsCount > 0 ? (
                      <span
                        className={
                          quiz.passed
                            ? "rounded-full bg-[#E6FAF2] px-2.5 py-0.5 text-[11px] font-black text-[#007547]"
                            : "rounded-full bg-[#FFF1E6] px-2.5 py-0.5 text-[11px] font-black text-[#9A4F06]"
                        }
                      >
                        {quiz.passed ? t("quizPassed") : t("quizNotPassed")}
                      </span>
                    ) : null}
                  </div>

                  {quiz.attemptsCount === 0 ? (
                    <p className="mt-1.5 text-xs font-semibold text-[#6B7C96]">
                      {t("quizNotAttempted")}
                    </p>
                  ) : (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-[#47648A]">
                      {quiz.bestScorePercent !== null ? (
                        <span>
                          {t("quizBest", { score: num(quiz.bestScorePercent) })}
                        </span>
                      ) : null}
                      {quiz.latestScorePercent !== null ? (
                        <span>
                          {t("quizLatest", { score: num(quiz.latestScorePercent) })}
                        </span>
                      ) : null}
                      <span className="text-[#6B7C96]">
                        {t("quizAttempts", { count: num(quiz.attemptsCount) })}
                      </span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Attendance */}
        <section className="report-card game-card-3d rounded-3xl p-5 sm:p-6">
          <h2 className="inline-flex items-center gap-2 text-lg font-black text-[#1B1F3B]">
            <CalendarDays aria-hidden className="size-5 text-[#F6921E]" />
            {t("attendanceTitle")}
          </h2>

          {attendance.total === 0 || attendancePercent === null ? (
            <p className="mt-3 text-sm font-medium text-[#525B7A]">{t("attendanceEmpty")}</p>
          ) : (
            <>
              <div className="mt-3 flex items-end gap-3">
                <span className="text-4xl font-black tracking-tight text-[#009B85]">
                  {t("attendancePercent", { percent: num(attendancePercent) })}
                </span>
              </div>
              <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#E8F1FB]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FFB13D] to-[#F6921E]"
                  style={{ width: `${attendancePercent}%` }}
                />
              </div>
              <p className="mt-2 text-sm font-semibold text-[#525B7A]">
                {t("attendanceSummary", {
                  present: num(attendance.present),
                  total: num(attendance.total),
                })}
              </p>
            </>
          )}
        </section>
      </div>

      {/* Teacher feedback */}
      <section className="report-card game-card-3d rounded-3xl p-5 sm:p-6">
        <h2 className="inline-flex items-center gap-2 text-lg font-black text-[#1B1F3B]">
          <MessageSquare aria-hidden className="size-5 text-[#EC1D5A]" />
          {t("feedbackTitle")}
        </h2>

        {feedback.length === 0 ? (
          <p className="mt-3 text-sm font-medium text-[#525B7A]">{t("feedbackEmpty")}</p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {feedback.map((item) => {
              const note = item.feedback?.trim() ?? "";
              return (
                <li
                  key={item.submissionId}
                  className="rounded-2xl border border-[#E3ECF9] bg-white px-3.5 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 text-sm font-black text-[#1B1F3B]">
                      {pick(locale, {
                        en: item.missionTitleEn,
                        bn: item.missionTitleBn,
                      })}
                    </p>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F3E8FF] px-2.5 py-0.5 text-[11px] font-black text-[#581A68]">
                      {t("marksLabel")}:{" "}
                      {item.marks !== null
                        ? t("marksValue", { marks: num(item.marks) })
                        : t("marksNotRecorded")}
                    </span>
                  </div>
                  {note.length > 0 ? (
                    <p className="mt-2 text-sm leading-relaxed font-medium whitespace-pre-wrap text-[#33415C]">
                      {note}
                    </p>
                  ) : null}
                  {item.reviewedAt ? (
                    <p className="mt-1.5 text-[11px] font-semibold text-[#6B7C96]">
                      {formatIso(item.reviewedAt, locale)}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Badges */}
        <section className="report-card game-card-3d rounded-3xl p-5 sm:p-6">
          <h2 className="inline-flex items-center gap-2 text-lg font-black text-[#1B1F3B]">
            <Award aria-hidden className="size-5 text-[#FBB03B]" />
            {t("badgesTitle")}
          </h2>

          {badges.length === 0 ? (
            <p className="mt-3 text-sm font-medium text-[#525B7A]">{t("badgesEmpty")}</p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-2">
              {badges.map((badge) => (
                <li
                  key={badge.id}
                  className="inline-flex items-center gap-2 rounded-2xl border border-[#FCE7B2] bg-[#FFF9E8] px-3 py-2"
                >
                  <span aria-hidden className="text-lg">
                    🏅
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-black text-[#5B3A00]">
                      {pick(locale, { en: badge.titleEn, bn: badge.titleBn })}
                    </span>
                    <span className="block text-[10px] font-semibold text-[#8A6A24]">
                      {formatIso(badge.awardedAt, locale)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Certificates for this course */}
        <section className="report-card game-card-3d rounded-3xl p-5 sm:p-6">
          <h2 className="inline-flex items-center gap-2 text-lg font-black text-[#1B1F3B]">
            <GraduationCap aria-hidden className="size-5 text-[#009B85]" />
            {t("certificatesTitle")}
          </h2>

          {certificates.length === 0 ? (
            <p className="mt-3 text-sm font-medium text-[#525B7A]">{t("certificatesEmpty")}</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {certificates.map((certificate) => (
                <li
                  key={certificate.id}
                  className="rounded-2xl border border-[#BFEFE2] bg-[#F0FDF8] px-3.5 py-3"
                >
                  <p className="text-xs font-black tracking-wide text-[#007547]">
                    {t("certificateSerial", { serial: certificate.serial })}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-[#47648A]">
                    {t("certificateIssuedOn", {
                      date: formatIso(certificate.issuedAt, locale),
                    })}
                  </p>
                  <Link
                    href={`/verify/${certificate.serial}`}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-black text-[#009B85] hover:underline"
                  >
                    {t("certificateVerify")}
                    <ExternalLink aria-hidden className="size-3.5" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Footer */}
      <footer className="space-y-1 px-1 pb-2 text-center text-[11px] font-semibold text-muted-foreground">
        <p>{t("expiresNote", { date: formatIso(report.expiresAt, locale) })}</p>
        <p className="report-no-print print:hidden">{t("printHint")}</p>
      </footer>
    </div>
  );
}
