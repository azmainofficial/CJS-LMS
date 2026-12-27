import type { Metadata } from "next";
import { asc, desc, eq, ne } from "drizzle-orm";
import { UserPlus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/action-form";
import { Field, inputClass, selectClass } from "@/components/admin/field";
import { AdminPageHeader } from "@/components/admin/page-header";
import { SubmitButton } from "@/components/admin/submit-button";
import { getDb } from "@/db";
import { allowlistEntries, batches, courses } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { formatDate, formatNumber, pick } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { USER_ROLES } from "@/lib/validation/admin";
import {
  inviteEmail,
  resendInvite,
  revokeInvite,
  updateAllowlistRole,
} from "@/server/actions/allowlist";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminAllowlist");
  return { title: t("metaTitle") };
}

type AllowlistRow = {
  id: string;
  email: string;
  role: (typeof USER_ROLES)[number];
  displayName: string | null;
  defaultBatchId: string | null;
  status: "invited" | "accepted" | "revoked";
  createdAt: Date;
  acceptedAt: Date | null;
  batchName: string | null;
  courseTitleEn: string | null;
  courseTitleBn: string | null;
};

/**
 * `/admin/allowlist` — invite emails, edit invited entries, revoke access and
 * re-invite revoked emails (docs/08 §2.2 rules 4–6, §6.9). No emails are sent
 * in v1: the admin copies the sign-in link and shares it directly.
 */
export default async function AdminAllowlistPage() {
  await requireRole("admin");
  const locale = (await getLocale()) as AppLocale;
  const [t, tRoles] = await Promise.all([
    getTranslations("AdminAllowlist"),
    getTranslations("Roles"),
  ]);
  const db = getDb();

  const entryColumns = {
    id: allowlistEntries.id,
    email: allowlistEntries.email,
    role: allowlistEntries.role,
    displayName: allowlistEntries.displayName,
    defaultBatchId: allowlistEntries.defaultBatchId,
    status: allowlistEntries.status,
    createdAt: allowlistEntries.createdAt,
    acceptedAt: allowlistEntries.acceptedAt,
    batchName: batches.name,
    courseTitleEn: courses.titleEn,
    courseTitleBn: courses.titleBn,
  };

  const [activeEntries, revokedEntries, batchRows] = await Promise.all([
    db
      .select(entryColumns)
      .from(allowlistEntries)
      .leftJoin(batches, eq(allowlistEntries.defaultBatchId, batches.id))
      .leftJoin(courses, eq(batches.courseId, courses.id))
      .where(ne(allowlistEntries.status, "revoked"))
      .orderBy(desc(allowlistEntries.createdAt)) as Promise<AllowlistRow[]>,
    db
      .select(entryColumns)
      .from(allowlistEntries)
      .leftJoin(batches, eq(allowlistEntries.defaultBatchId, batches.id))
      .leftJoin(courses, eq(batches.courseId, courses.id))
      .where(eq(allowlistEntries.status, "revoked"))
      .orderBy(desc(allowlistEntries.createdAt))
      .limit(100) as Promise<AllowlistRow[]>,
    db
      .select({
        id: batches.id,
        name: batches.name,
        courseTitleEn: courses.titleEn,
        courseTitleBn: courses.titleBn,
      })
      .from(batches)
      .innerJoin(courses, eq(batches.courseId, courses.id))
      .orderBy(asc(courses.sortOrder), asc(courses.titleEn), asc(batches.name)),
  ]);

  const batchOptions = batchRows.map((batch) => ({
    id: batch.id,
    label: `${pick(locale, { en: batch.courseTitleEn, bn: batch.courseTitleBn })} — ${batch.name}`,
  }));

  function batchLabel(entry: AllowlistRow): string | null {
    if (!entry.batchName) return null;
    if (!entry.courseTitleEn || !entry.courseTitleBn) return entry.batchName;
    return `${pick(locale, { en: entry.courseTitleEn, bn: entry.courseTitleBn })} — ${entry.batchName}`;
  }

  const roleOptions = USER_ROLES.map((role) => (
    <option key={role} value={role}>
      {tRoles(role)}
    </option>
  ));

  const batchSelectOptions = batchOptions.map((batch) => (
    <option key={batch.id} value={batch.id}>
      {batch.label}
    </option>
  ));

  return (
    <div>
      <AdminPageHeader
        icon={<UserPlus className="size-5" />}
        title={t("title")}
        subtitle={t("subtitle")}
      />

      <section className="mt-6 rounded-2xl border bg-card p-4 shadow-xs sm:p-5">
        <h2 className="text-sm font-bold">{t("inviteHeading")}</h2>
        <ActionForm action={inviteEmail} resetOnSuccess className="mt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("emailLabel")} htmlFor="invite-email" className="sm:col-span-2">
              <input
                id="invite-email"
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="off"
                inputMode="email"
                placeholder={t("emailPlaceholder")}
                className={inputClass}
              />
            </Field>
            <Field label={t("roleLabel")} htmlFor="invite-role">
              <select
                id="invite-role"
                name="role"
                defaultValue="student"
                className={selectClass}
              >
                {roleOptions}
              </select>
            </Field>
            <Field label={t("displayNameLabel")} htmlFor="invite-display-name">
              <input
                id="invite-display-name"
                name="displayName"
                maxLength={80}
                autoComplete="off"
                placeholder={t("displayNamePlaceholder")}
                className={inputClass}
              />
            </Field>
            <Field
              label={t("passwordLabel")}
              htmlFor="invite-password"
              hint={t("passwordHint")}
              className="sm:col-span-2"
            >
              <input
                id="invite-password"
                name="password"
                type="text"
                minLength={6}
                maxLength={128}
                autoComplete="new-password"
                placeholder={t("passwordPlaceholder")}
                className={inputClass}
              />
            </Field>
            <Field
              label={t("defaultBatchLabel")}
              htmlFor="invite-default-batch"
              hint={t("defaultBatchHint")}
              className="sm:col-span-2"
            >
              <select
                id="invite-default-batch"
                name="defaultBatchId"
                defaultValue=""
                className={selectClass}
              >
                <option value="">{t("noBatchOption")}</option>
                {batchSelectOptions}
              </select>
            </Field>
          </div>
          <SubmitButton
            label={t("inviteSubmit")}
            pendingLabel={t("inviting")}
            size="lg"
            className="h-10 w-full px-5 sm:w-auto"
          />
        </ActionForm>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-bold">
          {t("activeHeading", { count: formatNumber(activeEntries.length, locale) })}
        </h2>

        {activeEntries.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed bg-card p-5 text-sm text-muted-foreground">
            {t("activeEmpty")}
          </p>
        ) : (
          <ul className="mt-3 space-y-4">
            {activeEntries.map((entry) => {
              const accepted = entry.status === "accepted";
              const batch = batchLabel(entry);

              return (
                <li key={entry.id} className="rounded-2xl border bg-card p-4 shadow-xs sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold break-all sm:text-base">{entry.email}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {entry.displayName ? (
                          <span className="font-semibold text-foreground/80">
                            {entry.displayName} ·{" "}
                          </span>
                        ) : null}
                        {t("addedOn", { date: formatDate(entry.createdAt, locale) })}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
                          accepted
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                            : "bg-amber-500/15 text-amber-700 dark:text-amber-400",
                        )}
                      >
                        {t(`status.${entry.status}`)}
                      </span>
                      <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                        {tRoles(entry.role)}
                      </span>
                    </div>
                  </div>

                  <p className="mt-2 text-xs text-muted-foreground">
                    {batch ? t("defaultBatchValue", { batch }) : t("noDefaultBatch")}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2">
                    <ActionForm
                      action={revokeInvite}
                      className="flex flex-wrap items-center gap-x-2 gap-y-1 space-y-0"
                    >
                      <input type="hidden" name="entryId" value={entry.id} />
                      <SubmitButton
                        label={t("revoke")}
                        pendingLabel={t("revoking")}
                        variant="destructive"
                        size="sm"
                        className="rounded-full"
                      />
                    </ActionForm>
                    <ActionForm
                      action={resendInvite}
                      copySignInLinkOnSuccess
                      className="flex flex-wrap items-center gap-x-2 gap-y-1 space-y-0"
                    >
                      <input type="hidden" name="entryId" value={entry.id} />
                      <SubmitButton
                        label={t("copyLink")}
                        pendingLabel={t("copying")}
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                      />
                    </ActionForm>
                  </div>

                  <details className="mt-3 rounded-xl border bg-background/60 px-3 py-2">
                    <summary className="cursor-pointer text-xs font-semibold text-primary select-none">
                      {t("editSummary")}
                    </summary>
                    <div className="pt-3">
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {accepted ? t("acceptedNotice") : t("invitedNotice")}
                      </p>
                      <ActionForm action={updateAllowlistRole} className="mt-3">
                        <input type="hidden" name="entryId" value={entry.id} />
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field label={t("roleLabel")} htmlFor={`edit-role-${entry.id}`}>
                            <select
                              id={`edit-role-${entry.id}`}
                              name="role"
                              defaultValue={entry.role}
                              className={selectClass}
                            >
                              {roleOptions}
                            </select>
                          </Field>
                          {accepted ? null : (
                            <>
                              <Field
                                label={t("displayNameLabel")}
                                htmlFor={`edit-name-${entry.id}`}
                              >
                                <input
                                  id={`edit-name-${entry.id}`}
                                  name="displayName"
                                  maxLength={80}
                                  autoComplete="off"
                                  defaultValue={entry.displayName ?? ""}
                                  className={inputClass}
                                />
                              </Field>
                              <Field
                                label={t("defaultBatchLabel")}
                                htmlFor={`edit-batch-${entry.id}`}
                                className="sm:col-span-2"
                              >
                                <select
                                  id={`edit-batch-${entry.id}`}
                                  name="defaultBatchId"
                                  defaultValue={entry.defaultBatchId ?? ""}
                                  className={selectClass}
                                >
                                  <option value="">{t("noBatchOption")}</option>
                                  {batchSelectOptions}
                                </select>
                              </Field>
                            </>
                          )}
                        </div>
                        <SubmitButton
                          label={t("saveChanges")}
                          pendingLabel={t("saving")}
                          variant="secondary"
                          size="sm"
                          className="h-9 px-4"
                        />
                      </ActionForm>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-bold">
          {t("revokedHeading", { count: formatNumber(revokedEntries.length, locale) })}
        </h2>

        {revokedEntries.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed bg-card p-5 text-sm text-muted-foreground">
            {t("revokedEmpty")}
          </p>
        ) : (
          <ul className="mt-3 space-y-4">
            {revokedEntries.map((entry) => (
              <li
                key={entry.id}
                className="rounded-2xl border border-dashed bg-card p-4 shadow-xs sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold break-all sm:text-base">{entry.email}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {entry.displayName ? (
                        <span className="font-semibold text-foreground/80">
                          {entry.displayName} ·{" "}
                        </span>
                      ) : null}
                      {t("addedOn", { date: formatDate(entry.createdAt, locale) })}
                    </p>
                  </div>
                  <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                    {t("status.revoked")}
                  </span>
                </div>

                <details className="mt-3 rounded-xl border bg-background/60 px-3 py-2">
                  <summary className="cursor-pointer text-xs font-semibold text-primary select-none">
                    {t("reinviteSummary")}
                  </summary>
                  <div className="pt-3">
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {t("invitedNotice")}
                    </p>
                    <ActionForm action={inviteEmail} className="mt-3">
                      <input type="hidden" name="email" value={entry.email} />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label={t("roleLabel")} htmlFor={`reinvite-role-${entry.id}`}>
                          <select
                            id={`reinvite-role-${entry.id}`}
                            name="role"
                            defaultValue={entry.role}
                            className={selectClass}
                          >
                            {roleOptions}
                          </select>
                        </Field>
                        <Field
                          label={t("displayNameLabel")}
                          htmlFor={`reinvite-name-${entry.id}`}
                        >
                          <input
                            id={`reinvite-name-${entry.id}`}
                            name="displayName"
                            maxLength={80}
                            autoComplete="off"
                            defaultValue={entry.displayName ?? ""}
                            className={inputClass}
                          />
                        </Field>
                        <Field
                          label={t("defaultBatchLabel")}
                          htmlFor={`reinvite-batch-${entry.id}`}
                          className="sm:col-span-2"
                        >
                          <select
                            id={`reinvite-batch-${entry.id}`}
                            name="defaultBatchId"
                            defaultValue={entry.defaultBatchId ?? ""}
                            className={selectClass}
                          >
                            <option value="">{t("noBatchOption")}</option>
                            {batchSelectOptions}
                          </select>
                        </Field>
                      </div>
                      <SubmitButton
                        label={t("reinviteSubmit")}
                        pendingLabel={t("reinviting")}
                        size="sm"
                        className="h-9 px-4"
                      />
                    </ActionForm>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
