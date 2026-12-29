import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, Gamepad2, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import {
  signInLocalDevAction,
  signInWithGoogleAction,
  signInWithPasswordAction,
} from "@/actions/auth";
import { Bibo3DLazy } from "@/components/game/bibo-3d-lazy";
import { BiboCompanion } from "@/components/game/bibo-companion";
import { LivingWorldBg } from "@/components/game/living-world-bg";
import { ScrollQuestRail } from "@/components/game/scroll-quest-track";
import {
  SpriteStackCanvas,
  type SpriteStackPreset,
} from "@/components/game/sprite-stack-canvas";
import { TiltCard } from "@/components/game/tilt-card";
import { FadeIn } from "@/components/motion/fade-in";
import { isLocalDevAuthEnabled, LOCAL_DEV_DEMO_ACCOUNTS } from "@/lib/auth/local-dev";
import { getSessionUser } from "@/lib/dal";
import { roleHome } from "@/lib/rbac";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SignIn");
  return { title: t("metaTitle") };
}

function GoogleMark() {
  return (
    <span className="flex size-6 items-center justify-center rounded-full bg-white shadow-xs">
      <svg aria-hidden viewBox="0 0 24 24" className="size-4">
        <path
          fill="#4285F4"
          d="M21.35 12.22c0-.64-.06-1.25-.16-1.84H12v3.48h5.25a4.5 4.5 0 0 1-1.95 2.95v2.45h3.16c1.85-1.7 2.89-4.21 2.89-7.04Z"
        />
        <path
          fill="#34A853"
          d="M12 21.75c2.64 0 4.85-.87 6.46-2.37l-3.16-2.45c-.88.59-2 .94-3.3.94-2.54 0-4.69-1.71-5.46-4.02H3.28v2.53A9.75 9.75 0 0 0 12 21.75Z"
        />
        <path
          fill="#FBBC05"
          d="M6.54 13.85a5.86 5.86 0 0 1 0-3.7V7.62H3.28a9.75 9.75 0 0 0 0 8.76l3.26-2.53Z"
        />
        <path
          fill="#EA4335"
          d="M12 6.13c1.44 0 2.72.49 3.74 1.46l2.8-2.8C16.85 3.24 14.64 2.25 12 2.25a9.75 9.75 0 0 0-8.72 5.37l3.26 2.53c.77-2.31 2.92-4.02 5.46-4.02Z"
        />
      </svg>
    </span>
  );
}

type SignInPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const user = await getSessionUser();
  if (user) redirect(roleHome(user.role));

  const params = await searchParams;
  const errorCode = Array.isArray(params.error) ? params.error[0] : params.error;
  const t = await getTranslations("SignIn");
  const googleConfigured = Boolean(
    process.env.AUTH_GOOGLE_ID?.trim() &&
      process.env.AUTH_GOOGLE_SECRET?.trim() &&
      !process.env.AUTH_GOOGLE_ID.includes("local-dev-placeholder"),
  );

  const features: {
    preset: SpriteStackPreset;
    tileClass: string;
    descClass: string;
    title: string;
    description: string;
  }[] = [
    {
      preset: "robot",
      tileClass: "toy-tile-teal",
      descClass: "text-white/95",
      title: t("features.storyMap.title"),
      description: t("features.storyMap.description"),
    },
    {
      preset: "gear",
      tileClass: "toy-tile-orange",
      descClass: "text-[#1B1F3B]/90",
      title: t("features.video.title"),
      description: t("features.video.description"),
    },
    {
      preset: "trophy",
      tileClass: "toy-tile-purple",
      descClass: "text-white/95",
      title: t("features.build.title"),
      description: t("features.build.description"),
    },
  ];

  return (
    <LivingWorldBg>
      <ScrollQuestRail />
      <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:py-8 lg:py-12">
          <section className="grid items-start gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-8">
            {/* Hero Intro: Compact on mobile so Sign-In Card sits above the fold; Left-top on desktop */}
            <FadeIn className="order-1 lg:col-start-1 lg:row-start-1">
              <div className="flex items-center justify-between gap-3 lg:block">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#FBB03B]/50 bg-[#FFF8E6] px-3 py-0.5 text-[11px] font-black text-[#8F4A00] shadow-xs sm:px-3.5 sm:py-1 sm:text-xs">
                    <Sparkles aria-hidden className="size-3.5 text-[#D97706]" />
                    {t("badge")}
                  </p>

                  <h1 className="mt-2.5 text-2xl leading-tight font-black tracking-tight text-[#1B1F3B] text-balance sm:text-4xl lg:mt-3 lg:text-5xl">
                    {t("title")}
                  </h1>

                  <p className="mt-2 max-w-xl text-sm leading-relaxed font-medium text-[#525B7A] sm:text-base lg:mt-3 lg:text-lg">
                    {t("subtitle")}
                  </p>
                </div>

                {/* Lazy-loaded 3D Bibo Showcase (compact sidekick on mobile, centerpiece on desktop) */}
                <div className="shrink-0 lg:mt-4 lg:flex lg:items-center">
                  <Bibo3DLazy mood="hero" className="h-24 w-24 sm:h-32 sm:w-32 lg:h-52 lg:w-52" />
                </div>
              </div>
            </FadeIn>

            {/* Sign-In Card: Immediately above the fold on mobile (< lg), right column on desktop */}
            <FadeIn delay={0.08} className="order-2 lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <div className="game-card-3d rounded-3xl p-5 sm:p-7">
                <div className="flex justify-center">
                  <span
                    aria-hidden
                    className="game-btn-pink inline-flex size-11 items-center justify-center rounded-2xl"
                  >
                    <Gamepad2 className="size-5" />
                  </span>
                </div>

                <h2 className="mt-3 text-center text-2xl font-black tracking-tight text-[#1B1F3B]">
                  {t("cardHeading")}
                </h2>
                <p className="mt-1.5 text-center text-sm leading-relaxed text-[#525B7A]">
                  {t("cardSubtitle")}
                </p>

                {errorCode ? (
                  <p
                    role="alert"
                    className="mt-4 rounded-2xl border-2 border-[#EC1D5A]/30 bg-[#FFF0F5] px-4 py-3 text-sm font-bold text-[#B01040]"
                  >
                    {errorCode === "AccessDenied"
                      ? t("errors.accessDenied")
                      : errorCode === "InvalidCredentials"
                        ? t("errors.invalidCredentials")
                        : errorCode === "RateLimited"
                          ? t("errors.rateLimited")
                          : t("errors.generic")}
                  </p>
                ) : null}

                {/* Closed-Allowlist Email + Password Sign-In (works without Google Cloud) */}
                <form action={signInWithPasswordAction} className="mt-5 space-y-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-extrabold text-[#1B1F3B]">
                      {t("emailLabel")}
                    </span>
                    <input
                      type="email"
                      name="email"
                      required
                      autoComplete="email"
                      placeholder={t("emailPlaceholder")}
                      className="h-11 w-full rounded-2xl border-2 border-[#DCE7F7] bg-white px-3.5 text-sm font-medium text-[#1B1F3B] outline-none transition focus:border-[#009B85]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-extrabold text-[#1B1F3B]">
                      {t("passwordLabel")}
                    </span>
                    <input
                      type="password"
                      name="password"
                      required
                      minLength={6}
                      autoComplete="current-password"
                      placeholder={t("passwordPlaceholder")}
                      className="h-11 w-full rounded-2xl border-2 border-[#DCE7F7] bg-white px-3.5 text-sm font-medium text-[#1B1F3B] outline-none transition focus:border-[#009B85]"
                    />
                  </label>
                  <button
                    type="submit"
                    className="game-btn-3d game-btn-emerald h-12 w-full text-sm"
                  >
                    {t("passwordButton")}
                  </button>
                </form>

                {googleConfigured ? (
                  <form action={signInWithGoogleAction} className="mt-3">
                    <button
                      type="submit"
                      className="game-btn-3d game-btn-primary h-11 w-full text-xs"
                    >
                      <GoogleMark />
                      {t("googleButton")}
                    </button>
                  </form>
                ) : null}

                {isLocalDevAuthEnabled() ? (
                  <div className="mt-5 rounded-2xl border-2 border-dashed border-[#7C2A90]/35 bg-[#FAF5FF] p-4">
                    <p className="text-xs font-black tracking-wide text-[#7C2A90] uppercase">
                      {t("localDevHeading")}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#525B7A]">
                      {t("localDevSubtitle")}
                    </p>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {LOCAL_DEV_DEMO_ACCOUNTS.map((account) => (
                        <form key={account.email} action={signInLocalDevAction}>
                          <input type="hidden" name="email" value={account.email} />
                          <button
                            type="submit"
                            className={`game-btn-3d w-full py-2 text-xs ${
                              account.role === "student"
                                ? "game-btn-pink"
                                : account.role === "teacher"
                                  ? "game-btn-primary"
                                  : "game-btn-gold"
                            }`}
                          >
                            {t(`localDevRoles.${account.role}`)}
                          </button>
                        </form>
                      ))}
                    </div>
                    <form action={signInLocalDevAction} className="mt-3 flex gap-2">
                      <input
                        type="email"
                        name="email"
                        required
                        placeholder={t("localDevEmailPlaceholder")}
                        className="h-9 min-w-0 flex-1 rounded-xl border-2 border-[#DCE7F7] bg-white px-3 text-xs text-[#1B1F3B] placeholder:text-slate-400 outline-none focus:border-[#009B85]"
                      />
                      <button
                        type="submit"
                        className="game-btn-3d game-btn-primary px-3.5 py-1.5 text-xs"
                      >
                        {t("localDevSubmit")}
                      </button>
                    </form>
                  </div>
                ) : null}

                <p className="mt-4 text-center text-xs leading-relaxed text-[#525B7A]">
                  {t("allowlistNote")}
                </p>

                <div className="mt-3 text-center">
                  <Link
                    href="/pending"
                    className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#EC1D5A] underline-offset-4 hover:underline"
                  >
                    {t("notOnList")}
                    <ArrowRight aria-hidden className="size-4" />
                  </Link>
                </div>

                <div className="mt-6 rounded-2xl border-2 border-[#DCE7F7] bg-[#F5F9FF] p-4">
                  <p className="text-xs font-black tracking-wide text-[#007664] uppercase">
                    {t("pilotCoursesHeading")}
                  </p>
                  <ul className="mt-2 space-y-2 text-sm font-bold text-[#1B1F3B]">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-[#007664]" />
                      <span>{t("courseRobotics")}</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-[#7C2A90]" />
                      <span>{t("courseIot")}</span>
                    </li>
                  </ul>
                </div>
              </div>
            </FadeIn>

            {/* 3 Colorful 3D Toy Feature Cards: Below sign-in form on mobile, left-bottom on desktop */}
            <FadeIn delay={0.14} className="order-3 lg:col-start-1 lg:row-start-2">
              <ul className="grid gap-3.5 sm:grid-cols-3">
                {features.map(({ preset, tileClass, descClass, title, description }) => (
                  <li key={title}>
                    <TiltCard>
                      <div
                        className={`${tileClass} flex h-full flex-col items-center rounded-3xl p-4 text-center`}
                      >
                        <SpriteStackCanvas preset={preset} size={64} />
                        <h3 className="mt-2 text-sm font-black tracking-tight">{title}</h3>
                        <p className={`mt-1 text-xs leading-relaxed font-semibold ${descClass}`}>
                          {description}
                        </p>
                      </div>
                    </TiltCard>
                  </li>
                ))}
              </ul>
            </FadeIn>
          </section>

          <p className="mt-10 text-center text-xs leading-relaxed font-semibold text-[#525B7A]">
            {t("footerNote")}
          </p>
        </div>
      <BiboCompanion />
    </LivingWorldBg>
  );
}
