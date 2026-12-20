import { LogOut } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { signOutAction } from "@/actions/auth";
import { FadeIn } from "@/components/motion/fade-in";
import { Button } from "@/components/ui/button";
import type { SessionUser } from "@/lib/dal";

type RoleHomeRole = "student" | "teacher" | "admin";

const COPY = {
  student: { titleKey: "studentTitle", subtitleKey: "studentSubtitle" },
  teacher: { titleKey: "teacherTitle", subtitleKey: "teacherSubtitle" },
  admin: { titleKey: "adminTitle", subtitleKey: "adminSubtitle" },
} as const;

/**
 * Minimal role landing shared by /student, /teacher and /admin.
 * Real dashboards replace this as milestones M1–M7 land.
 */
export async function RoleHome({ user, role }: { user: SessionUser; role: RoleHomeRole }) {
  const [t, tRoles] = await Promise.all([
    getTranslations("RoleHome"),
    getTranslations("Roles"),
  ]);

  const copy = COPY[role];
  const firstName = user.displayName.trim().split(/\s+/)[0] || t("fallbackName");

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <FadeIn>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-4">
            <span
              aria-hidden
              className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-2xl"
            >
              🤖
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                {t(copy.titleKey, { name: firstName })}
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {t(copy.subtitleKey)}
              </p>
            </div>
          </div>
          <form action={signOutAction}>
            <Button type="submit" variant="outline" size="lg" className="rounded-full">
              <LogOut aria-hidden className="size-4" />
              {t("signOut")}
            </Button>
          </form>
        </div>
      </FadeIn>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <FadeIn delay={0.08} className="rounded-2xl border bg-card p-5 shadow-xs">
          <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {t("accountHeading")}
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-muted-foreground">{t("emailLabel")}</dt>
              <dd className="mt-0.5 font-medium break-all">{user.email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("roleLabel")}</dt>
              <dd className="mt-1">
                <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {tRoles(user.role)}
                </span>
              </dd>
            </div>
          </dl>
        </FadeIn>

        <FadeIn delay={0.16} className="rounded-2xl border border-primary/20 bg-primary/5 p-5">
          <h2 className="font-semibold">🚀 Creative Juniors LMS</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t("scaffoldNote")}
          </p>
        </FadeIn>
      </div>
    </div>
  );
}
