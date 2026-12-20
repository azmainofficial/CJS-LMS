import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Layers, LogOut, UserPlus, Users } from "lucide-react";
import { eq, isNull, ne } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { signOutAction } from "@/actions/auth";
import { FadeIn } from "@/components/motion/fade-in";
import { Button } from "@/components/ui/button";
import { getDb } from "@/db";
import { allowlistEntries, batches, courses, enrollments, users } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { formatNumber } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminHome");
  return { title: t("metaTitle") };
}

/** Admin overview: live counts + links to every admin setup section (M2). */
export default async function AdminHomePage() {
  const user = await requireRole("admin");
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("AdminHome");
  const db = getDb();

  // Counts only — v1 admin scale is tiny, so id-only selects keep this simple.
  const [allowlistRows, userRows, courseRows, batchRows, enrollmentRows] = await Promise.all([
    db
      .select({ id: allowlistEntries.id })
      .from(allowlistEntries)
      .where(ne(allowlistEntries.status, "revoked")),
    db.select({ id: users.id }).from(users).where(eq(users.isActive, true)),
    db.select({ id: courses.id }).from(courses),
    db.select({ id: batches.id }).from(batches),
    db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(isNull(enrollments.removedAt)),
  ]);

  const stats = [
    { key: "allowlist", value: allowlistRows.length },
    { key: "users", value: userRows.length },
    { key: "courses", value: courseRows.length },
    { key: "batches", value: batchRows.length },
    { key: "enrollments", value: enrollmentRows.length },
  ] as const;

  const cards = [
    { key: "allowlist", href: "/admin/allowlist", icon: UserPlus },
    { key: "users", href: "/admin/users", icon: Users },
    { key: "courses", href: "/admin/courses", icon: BookOpen },
    { key: "batches", href: "/admin/batches", icon: Layers },
  ] as const;

  const firstName = user.displayName.trim().split(/\s+/)[0] || t("fallbackName");

  return (
    <div>
      <FadeIn>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-4">
            <span
              aria-hidden
              className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-2xl"
            >
              🤖
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                {t("title", { name: firstName })}
              </h1>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {t("subtitle")}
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

      <FadeIn delay={0.06} className="mt-8">
        <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {t("statsHeading")}
        </h2>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((stat) => (
            <li key={stat.key} className="rounded-2xl border bg-card p-4 shadow-xs">
              <p className="text-2xl font-extrabold tracking-tight">
                {formatNumber(stat.value, locale)}
              </p>
              <p className="mt-1 text-xs leading-snug text-muted-foreground">
                {t(`stats.${stat.key}`)}
              </p>
            </li>
          ))}
        </ul>
      </FadeIn>

      <FadeIn delay={0.12} className="mt-8">
        <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {t("setupHeading")}
        </h2>
        <ul className="mt-3 grid gap-4 md:grid-cols-2">
          {cards.map(({ key, href, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="group flex h-full flex-col rounded-2xl border bg-card p-5 shadow-xs transition-colors outline-none hover:border-primary/40 hover:bg-primary/[0.03] focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span
                  aria-hidden
                  className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"
                >
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-3 text-base font-bold">{t(`cards.${key}.title`)}</h3>
                <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {t(`cards.${key}.description`)}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                  {t(`cards.${key}.cta`)}
                  <ArrowRight
                    aria-hidden
                    className="size-4 transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </FadeIn>
    </div>
  );
}
