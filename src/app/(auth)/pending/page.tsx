import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, KeyRound, MessageCircleQuestion, UserCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { FadeIn } from "@/components/motion/fade-in";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Pending");
  return { title: t("metaTitle") };
}

/** Help page for students/guardians whose Google account is not on the allowlist yet. */
export default async function PendingPage() {
  const t = await getTranslations("Pending");

  const steps = [
    { icon: MessageCircleQuestion, title: t("step1Title"), text: t("step1Text") },
    { icon: UserCheck, title: t("step2Title"), text: t("step2Text") },
    { icon: KeyRound, title: t("step3Title"), text: t("step3Text") },
  ];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-10 sm:py-14">
      <FadeIn className="rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
        <span aria-hidden className="text-4xl">
          🔑
        </span>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
          {t("subtitle")}
        </p>

        <ol className="mt-6 space-y-3">
          {steps.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="flex gap-3 rounded-2xl border bg-background/60 p-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon aria-hidden className="size-4.5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold">
                  {index + 1}. {title}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>

        <Link
          href="/sign-in"
          className={cn(
            buttonVariants({ size: "lg" }),
            "mt-6 h-11 rounded-full bg-[#006E5E] px-5 font-bold text-white hover:bg-[#00594C]",
          )}
        >
          <ArrowLeft aria-hidden className="size-4" />
          {t("backToSignIn")}
        </Link>
      </FadeIn>
    </div>
  );
}
