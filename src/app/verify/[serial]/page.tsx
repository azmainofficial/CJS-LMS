import type { Metadata } from "next";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { GraduationCap, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import { getDb } from "@/db";
import { certificates, courses, users } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import {
  firstNameForCertificate,
  isValidCertificateSerial,
  normalizeCertificateSerial,
} from "@/lib/certificates";
import { formatDate, pick } from "@/lib/i18n";
import { clientIpFromHeaders } from "@/lib/parent-report";
import { RATE_LIMIT_RULES, buildRateLimitKey, consumeRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Certificates");
  return {
    title: t("verifyMetaTitle"),
    description: t("verifyMetaDescription"),
    robots: { index: false, follow: false },
  };
}

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ serial: string }>;
}) {
  const { serial } = await params;
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("Certificates");
  const db = getDb();

  // Rate limit anonymous verification lookups per client IP.
  const headerStore = await headers();
  const clientIp = clientIpFromHeaders((name) => headerStore.get(name));
  const rate = await consumeRateLimit(
    db,
    buildRateLimitKey("verify", clientIp),
    RATE_LIMIT_RULES.certificateVerify,
  );

  if (!rate.allowed) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-12">
        <div className="game-card-3d w-full rounded-3xl p-8 text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-[#FFF4E5] text-[#C77D00]">
            <ShieldAlert aria-hidden className="size-8" />
          </span>
          <h1 className="mt-4 text-xl font-black text-[#1B1F3B]">{t("rateLimitedTitle")}</h1>
          <p className="mt-2 text-sm font-medium text-[#525B7A]">{t("rateLimitedBody")}</p>
        </div>
      </div>
    );
  }

  const normalized = normalizeCertificateSerial(serial);

  if (!isValidCertificateSerial(normalized)) {
    return <InvalidCertificateCard />;
  }

  const [row] = await db
    .select({
      serial: certificates.serial,
      issuedAt: certificates.issuedAt,
      displayName: users.displayName,
      name: users.name,
      titleEn: courses.titleEn,
      titleBn: courses.titleBn,
    })
    .from(certificates)
    .innerJoin(users, eq(certificates.studentId, users.id))
    .innerJoin(courses, eq(certificates.courseId, courses.id))
    .where(eq(certificates.serial, normalized))
    .limit(1);

  if (!row) {
    return <InvalidCertificateCard />;
  }

  const holderFirstName =
    firstNameForCertificate(row.displayName, row.name) || t("holderFallback");
  const courseTitle = pick(locale, { en: row.titleEn, bn: row.titleBn });

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-12">
      <article className="game-card-3d w-full overflow-hidden rounded-3xl">
        <div className="relative bg-gradient-to-br from-[#009B85] to-[#0073B8] px-6 pt-7 pb-8 text-center text-white">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-black tracking-wide uppercase">
            <GraduationCap aria-hidden className="size-3.5" />
            {t("verifyBadge")}
          </span>
          <span className="mx-auto mt-4 flex size-16 items-center justify-center rounded-full bg-white text-[#009B85] shadow-lg">
            <ShieldCheck aria-hidden className="size-9" />
          </span>
          <h1 className="mt-3 text-xl font-black sm:text-2xl">{t("validTitle")}</h1>
          <p className="mt-1 text-xs font-semibold text-white/85">{t("validBody")}</p>
        </div>

        <dl className="space-y-3 px-5 py-6 sm:px-6">
          <div className="rounded-2xl border border-[#E3ECF9] bg-white px-4 py-3">
            <dt className="text-[11px] font-black tracking-wide text-[#47648A] uppercase">
              {t("holderLabel")}
            </dt>
            <dd className="mt-0.5 text-base font-black text-[#1B1F3B]">{holderFirstName}</dd>
          </div>
          <div className="rounded-2xl border border-[#E3ECF9] bg-white px-4 py-3">
            <dt className="text-[11px] font-black tracking-wide text-[#47648A] uppercase">
              {t("courseLabel")}
            </dt>
            <dd className="mt-0.5 text-base font-black text-[#1B1F3B]">{courseTitle}</dd>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#E3ECF9] bg-white px-4 py-3">
              <dt className="text-[11px] font-black tracking-wide text-[#47648A] uppercase">
                {t("issuedLabel")}
              </dt>
              <dd className="mt-0.5 text-sm font-black text-[#1B1F3B]">
                {formatDate(row.issuedAt, locale)}
              </dd>
            </div>
            <div className="rounded-2xl border border-[#E3ECF9] bg-white px-4 py-3">
              <dt className="text-[11px] font-black tracking-wide text-[#47648A] uppercase">
                {t("serialLabel")}
              </dt>
              <dd className="mt-0.5 font-mono text-sm font-black tracking-wide text-[#1B1F3B]">
                {row.serial}
              </dd>
            </div>
          </div>
        </dl>
      </article>
    </div>
  );
}

async function InvalidCertificateCard() {
  const t = await getTranslations("Certificates");

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-12">
      <div className="game-card-3d w-full rounded-3xl p-8 text-center">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-[#FFF1F5] text-[#B01040]">
          <ShieldX aria-hidden className="size-8" />
        </span>
        <h1 className="mt-4 text-xl font-black text-[#1B1F3B]">{t("invalidTitle")}</h1>
        <p className="mt-2 text-sm font-medium text-[#525B7A]">{t("invalidBody")}</p>
      </div>
    </div>
  );
}
