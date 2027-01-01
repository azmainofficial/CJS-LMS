import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  KeyRound,
  MessageCircleQuestion,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SurfaceCard, tactileButtonClasses } from "@/components/fieldbook";
import { FadeIn } from "@/components/motion/fade-in";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Pending");
  return { title: t("metaTitle") };
}

/** Help page for students/guardians whose account is not on the allowlist yet. */
export default async function PendingPage() {
  const t = await getTranslations("Pending");

  const steps = [
    { icon: MessageCircleQuestion, title: t("step1Title"), text: t("step1Text") },
    { icon: UserCheck, title: t("step2Title"), text: t("step2Text") },
    { icon: ShieldCheck, title: t("step3Title"), text: t("step3Text") },
  ];

  return (
    <div className="cj-canvas flex flex-1 flex-col justify-center px-4 py-10 sm:py-14">
      <div className="mx-auto w-full max-w-2xl">
        <FadeIn>
          <SurfaceCard as="section" tone="fieldbook" padding="lg">
            <span
              aria-hidden
              className="inline-flex size-14 items-center justify-center rounded-[14px] border-2 border-[#D99B00]/45 bg-[#FFF5D6] text-[var(--quest-gold-ink)]"
            >
              <KeyRound className="size-7" />
            </span>

            <h1 className="font-display mt-4 text-2xl font-bold tracking-tight text-[var(--ink-primary)] text-balance sm:text-3xl">
              {t("title")}
            </h1>
            <p className="mt-2 text-sm leading-relaxed font-medium text-[var(--ink-secondary)] sm:text-base">
              {t("subtitle")}
            </p>

            <ol className="mt-6 space-y-3">
              {steps.map(({ icon: Icon, title, text }, index) => (
                <li
                  key={title}
                  className="cj-well flex gap-3.5 rounded-[14px] p-4"
                >
                  <span
                    aria-hidden
                    className="flex size-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--brand-teal)]/30 bg-[#E6F7F4] text-[var(--brand-teal-hover)]"
                  >
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display cj-tabular text-base font-bold text-[var(--ink-primary)]">
                      {index + 1}. {title}
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed font-medium text-[var(--ink-secondary)]">
                      {text}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-6">
              <Link
                href="/sign-in"
                className={tactileButtonClasses({ variant: "teal", size: "lg" })}
              >
                <ArrowLeft aria-hidden className="size-4" />
                <span>{t("backToSignIn")}</span>
              </Link>
            </div>
          </SurfaceCard>
        </FadeIn>
      </div>
    </div>
  );
}
