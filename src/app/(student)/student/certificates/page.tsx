import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import {
  ArrowLeft,
  Award,
  ExternalLink,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { getDb } from "@/db";
import { certificates, courses } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { selfHealStudentCertificates } from "@/lib/certificates";
import { requireRole } from "@/lib/dal";
import { formatDate, formatNumber, pick } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Certificates");
  return { title: t("metaTitle") };
}

export default async function StudentCertificatesPage() {
  const student = await requireRole("student");
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("Certificates");
  const db = getDb();

  // Best-effort lazy self-heal before listing (idempotent; never blocks page).
  try {
    await selfHealStudentCertificates(db, student.id);
  } catch (error) {
    console.error("StudentCertificatesPage self-heal failed:", error);
  }

  const rows = await db
    .select({
      id: certificates.id,
      serial: certificates.serial,
      issuedAt: certificates.issuedAt,
      titleEn: courses.titleEn,
      titleBn: courses.titleBn,
    })
    .from(certificates)
    .innerJoin(courses, eq(certificates.courseId, courses.id))
    .where(eq(certificates.studentId, student.id))
    .orderBy(desc(certificates.issuedAt));

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 pt-5 pb-28 lg:pb-10">
      <div className="rbx-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/student"
              className="rbx-btn-white inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black"
            >
              <ArrowLeft aria-hidden className="size-3.5 text-[#00A2FF]" />
              {t("backToDashboard")}
            </Link>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F3E8FF] px-2.5 py-0.5 text-[11px] font-black text-[#581A68] uppercase">
              <GraduationCap aria-hidden className="size-3" />
              {t("brandLabel")}
            </span>
          </div>
          <h1 className="mt-2.5 text-2xl font-black tracking-tight text-[#0F274A] sm:text-3xl">
            {t("heading")}
          </h1>
          <p className="mt-0.5 text-xs font-semibold text-[#47648A] sm:text-sm">
            {t("subtitle")}
          </p>
        </div>

        {rows.length > 0 ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-b from-[#FFD966] to-[#FBB03B] px-3.5 py-1.5 text-xs font-black text-[#5B3A00] shadow-sm">
            <Sparkles aria-hidden className="size-3.5" />
            {t("earnedCount", { count: formatNumber(rows.length, locale) })}
          </span>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <section className="rbx-panel rounded-3xl px-6 py-12 text-center">
          <div className="mx-auto flex size-20 items-center justify-center rounded-full bg-gradient-to-b from-[#FFF3D1] to-[#FFE1A6] text-[#B77900] shadow-inner">
            <Award aria-hidden className="size-10" />
          </div>
          <h2 className="mt-4 text-lg font-black text-[#0F274A]">{t("emptyTitle")}</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm font-semibold text-[#47648A]">
            {t("emptyBody")}
          </p>
          <Link
            href="/student"
            className="rbx-btn-play mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-black"
          >
            <ArrowLeft aria-hidden className="size-4" />
            {t("emptyCta")}
          </Link>
        </section>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="rbx-panel relative overflow-hidden rounded-3xl p-5"
            >
              <div
                aria-hidden
                className="pointer-events-none absolute -top-10 -right-10 size-36 rounded-full bg-gradient-to-br from-[#FFE9A8]/70 to-[#FFD1E0]/50 blur-2xl"
              />
              <div className="relative flex items-start gap-3.5">
                <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#FFE07A] to-[#F7A928] text-[#5B3A00] shadow-[0_4px_0_#C97F0A]">
                  <GraduationCap aria-hidden className="size-7" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-black tracking-widest text-[#009B85] uppercase">
                    {t("cardKicker")}
                  </p>
                  <h2 className="mt-0.5 text-lg leading-snug font-black text-[#0F274A]">
                    {pick(locale, { en: row.titleEn, bn: row.titleBn })}
                  </h2>
                  <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[#47648A]">
                    <ShieldCheck aria-hidden className="size-3.5 text-[#009B85]" />
                    {t("issuedOn", { date: formatDate(row.issuedAt, locale) })}
                  </p>
                </div>
              </div>

              <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#DCE7F7] bg-white/80 px-3 py-2.5">
                <span className="font-mono text-xs font-black tracking-wide text-[#0F274A]">
                  {t("certificateIdLabel", { serial: row.serial })}
                </span>
                <Link
                  href={`/verify/${row.serial}`}
                  className="rbx-btn-blue inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black"
                >
                  <ShieldCheck aria-hidden className="size-3.5" />
                  {t("verifyButton")}
                  <ExternalLink aria-hidden className="size-3" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
