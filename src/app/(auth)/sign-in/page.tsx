import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, Gamepad2, ShieldCheck, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import {
  signInLocalDevAction,
  signInWithGoogleAction,
  signInWithPasswordAction,
} from "@/actions/auth";
import { StatusBadge, SurfaceCard, TactileButton } from "@/components/fieldbook";
import { Bibo3DLazy } from "@/components/game/bibo-3d-lazy";
import {
  SpriteStackCanvas,
  type SpriteStackPreset,
} from "@/components/game/sprite-stack-canvas";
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
    <span className="flex size-6 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-white">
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
    accentClass: string;
    wellClass: string;
    title: string;
    description: string;
  }[] = [
    {
      preset: "robot",
      accentClass: "bg-[var(--brand-teal)]",
      wellClass: "bg-[#E6F7F4] border-[var(--brand-teal)]/25",
      title: t("features.storyMap.title"),
      description: t("features.storyMap.description"),
    },
    {
      preset: "gear",
      accentClass: "bg-[var(--quest-gold)]",
      wellClass: "bg-[#FFF5D6] border-[#D99B00]/35",
      title: t("features.video.title"),
      description: t("features.video.description"),
    },
    {
      preset: "trophy",
      accentClass: "bg-[var(--quest-cobalt)]",
      wellClass: "bg-[#EAF2FF] border-[var(--quest-cobalt)]/25",
      title: t("features.build.title"),
      description: t("features.build.description"),
    },
  ];

  return (
    <div className="cj-canvas flex-1">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-9 lg:py-12">
        <section className="grid items-start gap-6 lg:grid-cols-[1.12fr_0.88fr] lg:gap-10">
          {/* Hero Intro: Compact on mobile so the Sign-In card sits cleanly above the fold */}
          <FadeIn className="order-1 lg:col-start-1 lg:row-start-1">
            <div className="flex items-center justify-between gap-4 lg:block">
              <div className="min-w-0">
                <StatusBadge
                  tone="gold"
                  icon={<Sparkles className="size-3.5 text-[var(--quest-gold-ink)]" />}
                >
                  {t("badge")}
                </StatusBadge>

                <h1 className="font-display mt-3 text-2xl leading-tight font-bold tracking-tight text-[var(--ink-primary)] text-balance sm:text-4xl lg:mt-4 lg:text-[2.85rem] lg:leading-[1.08]">
                  {t("title")}
                </h1>

                <p className="mt-2.5 max-w-xl text-sm leading-relaxed font-semibold text-[var(--ink-secondary)] sm:text-base lg:mt-3.5 lg:text-lg">
                  {t("subtitle")}
                </p>
              </div>

              {/* Lazy-loaded 3D Bibo Showcase grounded in a crisp Fieldbook stage */}
              <div className="shrink-0 lg:mt-6 lg:w-full">
                <div className="flex items-center justify-center rounded-[20px] border-2 border-[var(--border-subtle)] bg-[var(--surface-recessed)] p-1.5 sm:p-2 lg:py-3">
                  <Bibo3DLazy
                    mood="hero"
                    className="h-20 w-20 sm:h-28 sm:w-28 lg:h-48 lg:w-48"
                  />
                </div>
              </div>
            </div>
          </FadeIn>

          {/* Sign-In Card: Above the fold on mobile, anchored right column on desktop */}
          <FadeIn
            delay={0.06}
            className="order-2 lg:col-start-2 lg:row-span-2 lg:row-start-1"
          >
            <SurfaceCard tone="fieldbook" padding="lg">
              <div className="flex items-center justify-center gap-2">
                <span
                  aria-hidden
                  className="flex size-11 items-center justify-center rounded-[14px] border-2 border-[var(--brand-teal-lip)] bg-[var(--brand-teal)] text-white shadow-[0_3px_0_var(--brand-teal-lip)]"
                >
                  <Gamepad2 className="size-5" />
                </span>
              </div>

              <h2 className="font-display mt-3.5 text-center text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
                {t("cardHeading")}
              </h2>
              <p className="mt-1.5 text-center text-sm leading-relaxed font-medium text-[var(--ink-secondary)]">
                {t("cardSubtitle")}
              </p>

              {errorCode ? (
                <p
                  role="alert"
                  className="mt-4 rounded-2xl border-2 border-[var(--quest-coral)]/40 bg-[#FFF1F4] px-4 py-3 text-sm font-bold text-[#9E143B]"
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

              {/* Closed-Allowlist Email + Password Sign-In */}
              <form action={signInWithPasswordAction} className="mt-5 space-y-3.5">
                <label className="block space-y-1.5">
                  <span className="block text-xs font-extrabold text-[var(--ink-primary)]">
                    {t("emailLabel")}
                  </span>
                  <input
                    type="email"
                    name="email"
                    required
                    autoComplete="email"
                    placeholder={t("emailPlaceholder")}
                    className="cj-focus-ring h-11 w-full rounded-[12px] border-2 border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 text-sm font-semibold text-[var(--ink-primary)] transition placeholder:text-slate-500 focus:border-[var(--quest-cobalt)]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="block text-xs font-extrabold text-[var(--ink-primary)]">
                    {t("passwordLabel")}
                  </span>
                  <input
                    type="password"
                    name="password"
                    required
                    minLength={6}
                    autoComplete="current-password"
                    placeholder={t("passwordPlaceholder")}
                    className="cj-focus-ring h-11 w-full rounded-[12px] border-2 border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 text-sm font-semibold text-[var(--ink-primary)] transition placeholder:text-slate-500 focus:border-[var(--quest-cobalt)]"
                  />
                </label>

                <TactileButton
                  type="submit"
                  variant="emerald"
                  size="lg"
                  fullWidth
                  className="font-display text-base tracking-wide"
                >
                  {t("passwordButton")}
                </TactileButton>
              </form>

              {googleConfigured ? (
                <form action={signInWithGoogleAction} className="mt-3">
                  <TactileButton type="submit" variant="surface" size="md" fullWidth>
                    <GoogleMark />
                    <span>{t("googleButton")}</span>
                  </TactileButton>
                </form>
              ) : null}

              {isLocalDevAuthEnabled() ? (
                <div className="mt-5 rounded-2xl border-2 border-dashed border-[var(--ops-violet)]/40 bg-[#F7F4FF] p-4">
                  <p className="text-xs font-extrabold tracking-wide text-[var(--ops-violet)] uppercase">
                    {t("localDevHeading")}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed font-medium text-[var(--ink-secondary)]">
                    {t("localDevSubtitle")}
                  </p>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {LOCAL_DEV_DEMO_ACCOUNTS.map((account) => (
                      <form key={account.email} action={signInLocalDevAction}>
                        <input type="hidden" name="email" value={account.email} />
                        <TactileButton
                          type="submit"
                          size="sm"
                          fullWidth
                          variant={
                            account.role === "student"
                              ? "teal"
                              : account.role === "teacher"
                                ? "cobalt"
                                : "violet"
                          }
                          className="px-2 text-xs"
                        >
                          {t(`localDevRoles.${account.role}`)}
                        </TactileButton>
                      </form>
                    ))}
                  </div>
                  <form action={signInLocalDevAction} className="mt-3 flex gap-2">
                    <input
                      type="email"
                      name="email"
                      required
                      placeholder={t("localDevEmailPlaceholder")}
                      className="cj-focus-ring h-11 min-w-0 flex-1 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-xs font-semibold text-[var(--ink-primary)] placeholder:text-slate-500 focus:border-[var(--quest-cobalt)]"
                    />
                    <TactileButton type="submit" variant="violet" size="sm">
                      {t("localDevSubmit")}
                    </TactileButton>
                  </form>
                </div>
              ) : null}

              <p className="mt-4 text-center text-xs leading-relaxed font-medium text-[var(--ink-secondary)]">
                {t("allowlistNote")}
              </p>

              <div className="mt-2.5 text-center">
                <Link
                  href="/pending"
                  className="cj-focus-ring inline-flex min-h-11 items-center justify-center rounded-[12px] px-2 text-center text-sm font-extrabold text-[var(--brand-teal-hover)] underline-offset-4 hover:text-[var(--brand-teal-lip)] hover:underline"
                >
                  <span>
                    {t("notOnList")}
                    <ArrowRight aria-hidden className="ml-1 inline size-4 align-[-2px]" />
                  </span>
                </Link>
              </div>

              <SurfaceCard tone="well" padding="sm" className="mt-4">
                <p className="text-xs font-extrabold tracking-wide text-[var(--brand-teal-hover)] uppercase">
                  {t("pilotCoursesHeading")}
                </p>
                <ul className="mt-2 space-y-2 text-sm font-bold text-[var(--ink-primary)]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-[var(--brand-teal)]"
                    />
                    <span>{t("courseRobotics")}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-[var(--quest-cobalt)]"
                    />
                    <span>{t("courseIot")}</span>
                  </li>
                </ul>
              </SurfaceCard>
            </SurfaceCard>
          </FadeIn>

          {/* 3 Tactile Fieldbook Feature Cards with SpriteStackCanvas voxel props */}
          <FadeIn delay={0.12} className="order-3 lg:col-start-1 lg:row-start-2">
            <ul className="grid gap-3.5 sm:grid-cols-3">
              {features.map(({ preset, accentClass, wellClass, title, description }) => (
                <li key={title} className="flex">
                  <SurfaceCard
                    tone="fieldbook"
                    padding="none"
                    className="flex w-full flex-col overflow-hidden"
                  >
                    <div aria-hidden className={`h-2 w-full ${accentClass}`} />
                    <div className="flex flex-1 flex-col items-center p-4 text-center">
                      <div
                        className={`flex size-16 items-center justify-center rounded-[14px] border ${wellClass}`}
                      >
                        <SpriteStackCanvas preset={preset} size={52} />
                      </div>
                      <h3 className="font-display mt-3 text-base font-bold tracking-tight text-[var(--ink-primary)]">
                        {title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed font-semibold text-[var(--ink-secondary)]">
                        {description}
                      </p>
                    </div>
                  </SurfaceCard>
                </li>
              ))}
            </ul>
          </FadeIn>
        </section>

        <p className="mt-10 flex items-center justify-center gap-1.5 text-center text-xs leading-relaxed font-semibold text-[var(--ink-secondary)]">
          <ShieldCheck aria-hidden className="size-4 shrink-0 text-[var(--brand-teal)]" />
          <span>{t("footerNote")}</span>
        </p>
      </div>
    </div>
  );
}
