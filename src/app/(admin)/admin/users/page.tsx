import type { Metadata } from "next";
import Link from "next/link";
import { desc, ne } from "drizzle-orm";
import { ArrowRight, Users } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/action-form";
import { Field, inputClass, selectClass } from "@/components/admin/field";
import { AdminPageHeader } from "@/components/admin/page-header";
import { ResetPasswordDialog } from "@/components/admin/reset-password-dialog";
import { SubmitButton } from "@/components/admin/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { getDb } from "@/db";
import { allowlistEntries, users, type UserRole } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { formatDate, formatNumber } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { USER_ROLES } from "@/lib/validation/admin";
import {
  deactivateUser,
  reactivateUser,
  updateDisplayName,
  updateRole,
} from "@/server/actions/users";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminUsers");
  return { title: t("metaTitle") };
}

const ROLE_RANK: Record<UserRole, number> = { admin: 0, teacher: 1, student: 2 };

/**
 * `/admin/users` — edit display names, change roles, deactivate, and
 * reactivate accounts (docs/08 §6.9). Revoked emails must be re-invited on the
 * Allowlist page before they can be reactivated.
 */
export default async function AdminUsersPage() {
  const actor = await requireRole("admin");
  const locale = (await getLocale()) as AppLocale;
  const [t, tRoles] = await Promise.all([
    getTranslations("AdminUsers"),
    getTranslations("Roles"),
  ]);
  const db = getDb();

  const [userRows, allowlistRows] = await Promise.all([
    db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        isActive: users.isActive,
        activatedAt: users.activatedAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt)),
    db
      .select({ email: allowlistEntries.email })
      .from(allowlistEntries)
      .where(ne(allowlistEntries.status, "revoked")),
  ]);

  const allowlistedEmails = new Set(allowlistRows.map((row) => row.email.toLowerCase()));

  const sortedUsers = [...userRows].sort(
    (a, b) =>
      ROLE_RANK[a.role] - ROLE_RANK[b.role] ||
      a.displayName.localeCompare(b.displayName) ||
      a.email.localeCompare(b.email),
  );

  const roleOptions = USER_ROLES.map((role) => (
    <option key={role} value={role}>
      {tRoles(role)}
    </option>
  ));

  return (
    <div>
      <AdminPageHeader
        icon={<Users className="size-5" />}
        title={t("title")}
        subtitle={t("subtitle")}
      />

      {sortedUsers.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed bg-card p-6 text-center">
          <p className="text-sm leading-relaxed text-muted-foreground">{t("empty")}</p>
          <Link
            href="/admin/allowlist"
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-4 h-10 rounded-full px-5")}
          >
            {t("emptyCta")}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      ) : (
        <section className="mt-6">
          <h2 className="text-sm font-bold">
            {t("listHeading", { count: formatNumber(sortedUsers.length, locale) })}
          </h2>
          <ul className="mt-3 space-y-4">
            {sortedUsers.map((user) => {
              const isSelf = user.id === actor.id;
              const hasActiveEntry = allowlistedEmails.has(user.email.toLowerCase());
              const pending = !user.activatedAt;

              return (
                <li key={user.id} className="rounded-2xl border bg-card p-4 shadow-xs sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold break-words sm:text-base">
                        <span>{user.displayName || user.email}</span>
                        {isSelf ? (
                          <span className="inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                            {t("you")}
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-xs break-all text-muted-foreground">{user.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                        {tRoles(user.role)}
                      </span>
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
                          user.isActive
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                            : "bg-destructive/10 text-destructive",
                        )}
                      >
                        {user.isActive ? t("active") : t("inactive")}
                      </span>
                    </div>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {pending
                      ? t("pendingActivation")
                      : t("activatedOn", {
                          date: formatDate(user.activatedAt as Date, locale),
                        })}{" "}
                    · {t("addedOn", { date: formatDate(user.createdAt, locale) })}
                  </p>

                  {isSelf ? (
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      {t("selfRoleNote")}
                    </p>
                  ) : null}
                  {!user.isActive && !hasActiveEntry ? (
                    <p className="mt-2 text-xs leading-relaxed font-medium text-amber-700 dark:text-amber-400">
                      {t("revokedNote")}
                    </p>
                  ) : null}

                  <div className="mt-4 grid gap-4 lg:grid-cols-2">
                    <ActionForm
                      action={updateDisplayName}
                      className="flex flex-wrap items-end gap-2 space-y-0"
                    >
                      <input type="hidden" name="userId" value={user.id} />
                      <Field
                        label={t("displayNameLabel")}
                        htmlFor={`name-${user.id}`}
                        className="min-w-[11rem] flex-1"
                      >
                        <input
                          id={`name-${user.id}`}
                          name="displayName"
                          required
                          maxLength={80}
                          autoComplete="off"
                          defaultValue={user.displayName}
                          className={inputClass}
                        />
                      </Field>
                      <SubmitButton
                        label={t("saveName")}
                        pendingLabel={t("saving")}
                        variant="outline"
                        size="lg"
                        className="h-10 px-4"
                      />
                    </ActionForm>

                    {isSelf ? null : (
                      <ActionForm
                        action={updateRole}
                        className="flex flex-wrap items-end gap-2 space-y-0"
                      >
                        <input type="hidden" name="userId" value={user.id} />
                        <Field
                          label={t("roleLabel")}
                          htmlFor={`role-${user.id}`}
                          className="min-w-[9rem] flex-1"
                        >
                          <select
                            id={`role-${user.id}`}
                            name="role"
                            defaultValue={user.role}
                            className={selectClass}
                          >
                            {roleOptions}
                          </select>
                        </Field>
                        <SubmitButton
                          label={t("saveRole")}
                          pendingLabel={t("saving")}
                          variant="outline"
                          size="lg"
                          className="h-10 px-4"
                        />
                      </ActionForm>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
                    <ResetPasswordDialog
                      userId={user.id}
                      userLabel={user.displayName || user.email}
                      userEmail={user.email}
                    />

                    {isSelf ? null : user.isActive ? (
                      <ActionForm
                        action={deactivateUser}
                        className="flex flex-wrap items-center gap-x-2 gap-y-1 space-y-0"
                      >
                        <input type="hidden" name="userId" value={user.id} />
                        <SubmitButton
                          label={t("deactivate")}
                          pendingLabel={t("deactivating")}
                          variant="destructive"
                          size="sm"
                          className="rounded-full"
                        />
                      </ActionForm>
                    ) : hasActiveEntry ? (
                      <ActionForm
                        action={reactivateUser}
                        className="flex flex-wrap items-center gap-x-2 gap-y-1 space-y-0"
                      >
                        <input type="hidden" name="userId" value={user.id} />
                        <SubmitButton
                          label={t("reactivate")}
                          pendingLabel={t("reactivating")}
                          variant="secondary"
                          size="sm"
                          className="rounded-full"
                        />
                      </ActionForm>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
