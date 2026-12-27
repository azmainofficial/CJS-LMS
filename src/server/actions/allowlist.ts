"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { allowlistEntries, batches, sessions, users } from "@/db/schema";
import { actionError, actionSuccess, type ActionState } from "@/lib/admin/action-state";
import { formString } from "@/lib/admin/form";
import { writeAudit } from "@/lib/audit";
import { hashPassword, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { requireRole } from "@/lib/dal";
import { isUniqueViolation } from "@/lib/db-errors";
import {
  entryIdSchema,
  inviteSchema,
  updateAllowlistSchema,
} from "@/lib/validation/admin";

/**
 * Admin allowlist actions (docs/08 §2.2, §6.9).
 * Invited people still sign in with Google using this exact email; v1 sends
 * no emails — the admin shares the sign-in link/instructions manually.
 */

function revalidateAllowlist() {
  revalidatePath("/admin/allowlist");
  revalidatePath("/admin");
}

/** Finds a user row by email (case-insensitive) or by explicit id. */
async function findTargetUserId(
  tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  opts: { userId: string | null; email: string },
): Promise<string | null> {
  if (opts.userId) return opts.userId;
  const [user] = await tx
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.email}) = ${opts.email}`)
    .limit(1);
  return user?.id ?? null;
}

export async function inviteEmail(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = inviteSchema.safeParse({
    email: formString(formData, "email"),
    role: formString(formData, "role"),
    displayName: formString(formData, "displayName"),
    defaultBatchId: formString(formData, "defaultBatchId"),
  });
  if (!parsed.success) return actionError("invalidInput");
  const input = parsed.data;

  const rawPassword = formString(formData, "password").trim();
  if (
    rawPassword &&
    (rawPassword.length < MIN_PASSWORD_LENGTH || rawPassword.length > MAX_PASSWORD_LENGTH)
  ) {
    return actionError("invalidInput");
  }
  const passwordHash = rawPassword ? hashPassword(rawPassword) : null;

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      // Duplicate check against active (non-revoked) rows only — a revoked
      // email may be re-invited via a fresh row (partial unique index).
      const [existingEntry] = await tx
        .select({ id: allowlistEntries.id })
        .from(allowlistEntries)
        .where(
          and(
            sql`lower(${allowlistEntries.email}) = ${input.email}`,
            ne(allowlistEntries.status, "revoked"),
          ),
        )
        .limit(1);
      if (existingEntry) return actionError("alreadyAllowlisted");

      const defaultBatchId = input.role === "student" ? input.defaultBatchId : null;
      if (defaultBatchId) {
        const [batch] = await tx
          .select({ id: batches.id })
          .from(batches)
          .where(eq(batches.id, defaultBatchId))
          .limit(1);
        if (!batch) return actionError("batchNotFound");
      }

      const [entry] = await tx
        .insert(allowlistEntries)
        .values({
          email: input.email,
          role: input.role,
          displayName: input.displayName,
          passwordHash,
          defaultBatchId,
          status: "invited",
          invitedBy: actor.id,
        })
        .returning({ id: allowlistEntries.id });
      if (!entry) return actionError("unknown");

      // Re-inviting an email that already has a user row (e.g. previously
      // revoked) re-arms activation so the new role / display name / default
      // batch apply on the next sign-in. Progress rows are untouched.
      const [existingUser] = await tx
        .select({ id: users.id })
        .from(users)
        .where(sql`lower(${users.email}) = ${input.email}`)
        .limit(1);

      if (existingUser) {
        await tx
          .update(users)
          .set({ isActive: true, activatedAt: null, updatedAt: new Date() })
          .where(eq(users.id, existingUser.id));
        await tx.delete(sessions).where(eq(sessions.userId, existingUser.id));
      }

      await writeAudit(tx, {
        actorId: actor.id,
        action: "allowlist.invite",
        entityType: "allowlist_entry",
        entityId: entry.id,
        metadata: {
          email: input.email,
          role: input.role,
          defaultBatchId,
          reactivatedUserId: existingUser?.id ?? null,
        },
      });

      return actionSuccess("invited");
    });

    if (result.status === "success") revalidateAllowlist();
    return result;
  } catch (error) {
    if (isUniqueViolation(error)) return actionError("alreadyAllowlisted");
    console.error("inviteEmail failed:", error);
    return actionError("unknown");
  }
}

export async function updateAllowlistRole(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = updateAllowlistSchema.safeParse({
    entryId: formString(formData, "entryId"),
    role: formString(formData, "role"),
    displayName: formString(formData, "displayName"),
    defaultBatchId: formString(formData, "defaultBatchId"),
  });
  if (!parsed.success) return actionError("invalidInput");
  const input = parsed.data;

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [entry] = await tx
        .select()
        .from(allowlistEntries)
        .where(eq(allowlistEntries.id, input.entryId))
        .limit(1);
      if (!entry) return actionError("entryNotFound");
      if (entry.status === "revoked") return actionError("alreadyRevoked");

      const accepted = entry.status === "accepted";
      // For accepted entries only the role is editable: name and default batch
      // were already applied at activation (managed on Users / Batches).
      const defaultBatchId = accepted || input.role !== "student" ? null : input.defaultBatchId;

      if (defaultBatchId) {
        const [batch] = await tx
          .select({ id: batches.id })
          .from(batches)
          .where(eq(batches.id, defaultBatchId))
          .limit(1);
        if (!batch) return actionError("batchNotFound");
      }

      const now = new Date();
      let syncedUserId: string | null = null;
      if (accepted) {
        syncedUserId = await findTargetUserId(tx, {
          userId: entry.acceptedBy,
          email: entry.email,
        });
        if (syncedUserId === actor.id && input.role !== "admin") {
          return actionError("cannotChangeOwnRole");
        }
      }

      await tx
        .update(allowlistEntries)
        .set(
          accepted
            ? { role: input.role }
            : { role: input.role, displayName: input.displayName, defaultBatchId },
        )
        .where(eq(allowlistEntries.id, entry.id));

      if (accepted && syncedUserId) {
        await tx
          .update(users)
          .set({ role: input.role, updatedAt: now })
          .where(eq(users.id, syncedUserId));
      }

      await writeAudit(tx, {
        actorId: actor.id,
        action: "allowlist.update",
        entityType: "allowlist_entry",
        entityId: entry.id,
        metadata: {
          email: entry.email,
          previousRole: entry.role,
          role: input.role,
          accepted,
          syncedUserId,
        },
      });

      return actionSuccess("entryUpdated");
    });

    if (result.status === "success") {
      revalidateAllowlist();
      revalidatePath("/admin/users");
    }
    return result;
  } catch (error) {
    console.error("updateAllowlistRole failed:", error);
    return actionError("unknown");
  }
}

export async function revokeInvite(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = entryIdSchema.safeParse({ entryId: formString(formData, "entryId") });
  if (!parsed.success) return actionError("invalidInput");

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [entry] = await tx
        .select()
        .from(allowlistEntries)
        .where(eq(allowlistEntries.id, parsed.data.entryId))
        .limit(1);
      if (!entry) return actionError("entryNotFound");
      if (entry.status === "revoked") return actionError("alreadyRevoked");

      const targetUserId = await findTargetUserId(tx, {
        userId: entry.acceptedBy,
        email: entry.email,
      });
      if (
        targetUserId === actor.id ||
        entry.email.toLowerCase() === actor.email.toLowerCase()
      ) {
        return actionError("cannotDeactivateSelf");
      }

      await tx
        .update(allowlistEntries)
        .set({ status: "revoked" })
        .where(eq(allowlistEntries.id, entry.id));

      // Revoking also deactivates the linked user and kills their DB sessions
      // in the same transaction (docs/08 §2.2 rule 5). Re-inviting the email
      // later re-arms activation.
      if (targetUserId) {
        await tx
          .update(users)
          .set({ isActive: false, updatedAt: new Date() })
          .where(eq(users.id, targetUserId));
        await tx.delete(sessions).where(eq(sessions.userId, targetUserId));
      }

      await writeAudit(tx, {
        actorId: actor.id,
        action: "allowlist.revoke",
        entityType: "allowlist_entry",
        entityId: entry.id,
        metadata: {
          email: entry.email,
          previousStatus: entry.status,
          deactivatedUserId: targetUserId,
        },
      });

      return actionSuccess("revoked");
    });

    if (result.status === "success") {
      revalidateAllowlist();
      revalidatePath("/admin/users");
    }
    return result;
  } catch (error) {
    console.error("revokeInvite failed:", error);
    return actionError("unknown");
  }
}

export async function resendInvite(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = entryIdSchema.safeParse({ entryId: formString(formData, "entryId") });
  if (!parsed.success) return actionError("invalidInput");

  try {
    const db = getDb();
    const [entry] = await db
      .select({ id: allowlistEntries.id, email: allowlistEntries.email, status: allowlistEntries.status })
      .from(allowlistEntries)
      .where(eq(allowlistEntries.id, parsed.data.entryId))
      .limit(1);
    if (!entry) return actionError("entryNotFound");
    if (entry.status === "revoked") return actionError("alreadyRevoked");

    await writeAudit(db, {
      actorId: actor.id,
      action: "allowlist.resend_invite",
      entityType: "allowlist_entry",
      entityId: entry.id,
      metadata: { email: entry.email },
    });

    revalidateAllowlist();
    return actionSuccess("reminderReady");
  } catch (error) {
    console.error("resendInvite failed:", error);
    return actionError("unknown");
  }
}
