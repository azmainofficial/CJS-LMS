import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bot, CheckCircle2, PlayCircle, Wrench } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { signInLocalDevAction, signInWithGoogleAction } from "@/actions/auth";
import { FadeIn } from "@/components/motion/fade-in";
import { Button } from "@/components/ui/button";
import { isLocalDevAuthEnabled, LOCAL_DEV_DEMO_ACCOUNTS } from "@/lib/auth/local-dev";
import { getSessionUser } from "@/lib/dal";
import { roleHome } from "@/lib/rbac";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SignIn");
  return { title: t("metaTitle") };
}

function GoogleMark() {
  return (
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
  );
}

type SignInPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function SignInPage({ searchParams }: SignInPageProps) {
  // Already signed in with a valid allowlisted session → go to role home.
  const user = await getSessionUser();
  if (user) redirect(roleHome(user.role));

  const params = await searchParams;
  const errorCode = Array.isArray(params.error) ? params.error[0] : params.error;
  const t = await getTranslations("SignIn");

  const features = [
    {
      icon: Bot,
      title: t("features.storyMap.title"),
      description: t("features.storyMap.description"),
    },
    {
      icon: PlayCircle,
      title: t("features.video.title"),
      description: t("features.video.description"),
    },
    {
      icon: Wrench,
      title: t("features.build.title"),
      description: t("features.build.description"),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:py-12">
      <section className="grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr]">
        <FadeIn>
          <p className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <span aria-hidden>✨</span>
            {t("badge")}
          </p>
          <h1 className="mt-4 text-4xl leading-tight font-extrabold tracking-tight text-balance sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {t("subtitle")}
          </p>

          <ul className="mt-8 grid gap-3 sm:grid-cols-3">
            {features.map(({ icon: Icon, title, description }) => (
              <li key={title} className="rounded-2xl border bg-card p-4 shadow-xs">
                <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon aria-hidden className="size-4.5" />
                </span>
                <h2 className="mt-3 text-sm font-bold">{title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
              </li>
            ))}
          </ul>
        </FadeIn>

        <FadeIn delay={0.12}>
          <div className="rounded-3xl border bg-card p-6 shadow-sm sm:p-7">
            <span
              aria-hidden
              className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-2xl"
            >
              🤖
            </span>
            <h2 className="mt-4 text-2xl font-bold tracking-tight">{t("cardHeading")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t("cardSubtitle")}
            </p>

            {errorCode ? (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm leading-relaxed text-destructive"
              >
                {errorCode === "AccessDenied"
                  ? t("errors.accessDenied")
                  : t("errors.generic")}
              </p>
            ) : null}

            <form action={signInWithGoogleAction} className="mt-5">
              <Button type="submit" className="h-11 w-full rounded-full text-sm font-semibold">
                <GoogleMark />
                {t("googleButton")}
              </Button>
            </form>

            {isLocalDevAuthEnabled() ? (
              <div className="mt-5 rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-4">
                <p className="text-xs font-bold tracking-wide text-primary uppercase">
                  {t("localDevHeading")}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {t("localDevSubtitle")}
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {LOCAL_DEV_DEMO_ACCOUNTS.map((account) => (
                    <form key={account.email} action={signInLocalDevAction}>
                      <input type="hidden" name="email" value={account.email} />
                      <Button
                        type="submit"
                        variant="outline"
                        size="sm"
                        className="w-full rounded-xl text-xs font-semibold"
                      >
                        {t(`localDevRoles.${account.role}`)}
                      </Button>
                    </form>
                  ))}
                </div>
                <form action={signInLocalDevAction} className="mt-3 flex gap-2">
                  <input
                    type="email"
                    name="email"
                    required
                    placeholder={t("localDevEmailPlaceholder")}
                    className="h-9 min-w-0 flex-1 rounded-xl border bg-background px-3 text-xs outline-none focus:border-primary"
                  />
                  <Button type="submit" size="sm" variant="secondary" className="rounded-xl text-xs">
                    {t("localDevSubmit")}
                  </Button>
                </form>
              </div>
            ) : null}

            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {t("allowlistNote")}
            </p>

            <Link
              href="/pending"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              {t("notOnList")}
              <ArrowRight aria-hidden className="size-4" />
            </Link>

            <div className="mt-6 rounded-2xl bg-primary/5 p-4">
              <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                {t("pilotCoursesHeading")}
              </p>
              <ul className="mt-2 space-y-2 text-sm font-medium">
                <li className="flex items-start gap-2">
                  <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>{t("courseRobotics")}</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>{t("courseIot")}</span>
                </li>
              </ul>
            </div>
          </div>
        </FadeIn>
      </section>

      <p className="mt-10 text-center text-xs leading-relaxed text-muted-foreground">
        {t("footerNote")}
      </p>
    </div>
  );
}
