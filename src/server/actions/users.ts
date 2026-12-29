"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { getDb, type DbTransaction } from "@/db";
import { allowlistEntries, sessions, users } from "@/db/schema";
import { actionError, actionSuccess, type ActionState } from "@/lib/admin/action-state";
import { formString } from "@/lib/admin/form";
import { writeAudit } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";
import { requireRole } from "@/lib/dal";
import {
  displayNameSchema,
  resetPasswordSchema,
  roleUpdateSchema,
  userIdSchema,
} from "@/lib/validation/admin";

/**
 * Admin user-management actions (docs/08 §2.2, §6.9).
 * Admin only; roles/isActive are read fresh from the DB on every request,
 * so changes apply on the target user's next request.
 */

function revalidateUsers() {
  revalidatePath("/admin/users");
  revalidatePath("/admin");
  revalidatePath("/admin/allowlist");
  revalidatePath("/admin/batches");
}

/** Keeps the accepted allowlist row's role in sync with the user's role. */
async function syncAllowlistRole(
  tx: DbTransaction,
  userId: string,
  email: string,
  role: "admin" | "teacher" | "student",
): Promise<void> {
  await tx
    .update(allowlistEntries)
    .set({ role })
    .where(
      sql`(${allowlistEntries.acceptedBy} = ${userId} or lower(${allowlistEntries.email}) = lower(${email})) and ${allowlistEntries.status} = 'accepted'`,
    );
}

export async function updateDisplayName(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = displayNameSchema.safeParse({
    userId: formString(formData, "userId"),
    displayName: formString(formData, "displayName"),
  });
  if (!parsed.success) return actionError("invalidInput");
  const input = parsed.data;

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [target] = await tx
        .select({ id: users.id, email: users.email, displayName: users.displayName })
        .from(users)
        .where(eq(users.id, input.userId))
        .limit(1);
      if (!target) return actionError("userNotFound");

      await tx
        .update(users)
        .set({ displayName: input.displayName, updatedAt: new Date() })
        .where(eq(users.id, target.id));

      await writeAudit(tx, {
        actorId: actor.id,
        action: "user.update_display_name",
        entityType: "user",
        entityId: target.id,
        metadata: { email: target.email, previous: target.displayName, displayName: input.displayName },
      });

      return actionSuccess("userUpdated");
    });

    if (result.status === "success") revalidateUsers();
    return result;
  } catch (error) {
    console.error("updateDisplayName failed:", error);
    return actionError("unknown");
  }
}

export async function updateRole(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = roleUpdateSchema.safeParse({
    userId: formString(formData, "userId"),
    role: formString(formData, "role"),
  });
  if (!parsed.success) return actionError("invalidInput");
  const input = parsed.data;

  // Guard against an admin locking themselves out of the console.
  if (input.userId === actor.id) return actionError("cannotChangeOwnRole");

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [target] = await tx
        .select({ id: users.id, email: users.email, role: users.role })
        .from(users)
        .where(eq(users.id, input.userId))
        .limit(1);
      if (!target) return actionError("userNotFound");
      if (target.role === input.role) return actionSuccess("roleUpdated");

      await tx
        .update(users)
        .set({ role: input.role, updatedAt: new Date() })
        .where(eq(users.id, target.id));

      await syncAllowlistRole(tx, target.id, target.email, input.role);

      await writeAudit(tx, {
        actorId: actor.id,
        action: "user.update_role",
        entityType: "user",
        entityId: target.id,
        metadata: { email: target.email, previousRole: target.role, role: input.role },
      });

      return actionSuccess("roleUpdated");
    });

    if (result.status === "success") revalidateUsers();
    return result;
  } catch (error) {
    console.error("updateRole failed:", error);
    return actionError("unknown");
  }
}

export async function deactivateUser(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = userIdSchema.safeParse({ userId: formString(formData, "userId") });
  if (!parsed.success) return actionError("invalidInput");

  if (parsed.data.userId === actor.id) return actionError("cannotDeactivateSelf");

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [target] = await tx
        .select({ id: users.id, email: users.email, role: users.role, isActive: users.isActive })
        .from(users)
        .where(eq(users.id, parsed.data.userId))
        .limit(1);
      if (!target) return actionError("userNotFound");
      if (!target.isActive) return actionSuccess("deactivated");

      await tx
        .update(users)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(users.id, target.id));

      // Kill every database session in the same transaction (docs/08 §2.2 rule 5).
      await tx.delete(sessions).where(eq(sessions.userId, target.id));

      await writeAudit(tx, {
        actorId: actor.id,
        action: "user.deactivate",
        entityType: "user",
        entityId: target.id,
        metadata: { email: target.email, role: target.role },
      });

      return actionSuccess("deactivated");
    });

    if (result.status === "success") revalidateUsers();
    return result;
  } catch (error) {
    console.error("deactivateUser failed:", error);
    return actionError("unknown");
  }
}

export async function reactivateUser(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = userIdSchema.safeParse({ userId: formString(formData, "userId") });
  if (!parsed.success) return actionError("invalidInput");

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [target] = await tx
        .select({ id: users.id, email: users.email, role: users.role, isActive: users.isActive })
        .from(users)
        .where(eq(users.id, parsed.data.userId))
        .limit(1);
      if (!target) return actionError("userNotFound");
      if (target.isActive) return actionSuccess("reactivated");

      // A deactivated user can only come back while their email still has an
      // active (non-revoked) allowlist entry; revoked emails must be re-invited.
      const [entry] = await tx
        .select({ id: allowlistEntries.id })
        .from(allowlistEntries)
        .where(
          and(
            sql`lower(${allowlistEntries.email}) = lower(${target.email})`,
            sql`${allowlistEntries.status} <> 'revoked'`,
          ),
        )
        .limit(1);
      if (!entry) return actionError("notAllowlisted");

      await tx
        .update(users)
        .set({ isActive: true, updatedAt: new Date() })
        .where(eq(users.id, target.id));

      await writeAudit(tx, {
        actorId: actor.id,
        action: "user.reactivate",
        entityType: "user",
        entityId: target.id,
        metadata: { email: target.email, role: target.role },
      });

      return actionSuccess("reactivated");
    });

    if (result.status === "success") revalidateUsers();
    return result;
  } catch (error) {
    console.error("reactivateUser failed:", error);
    return actionError("unknown");
  }
}

/**
 * Admin-only starter password reset:
 * - Validates password length policy via Zod
 * - Hashes with constant-time `scrypt`
 * - Syncs active allowlist entry hash (if present)
 * - Immediately revokes every active DB session for the target user
 * - Records an audit entry without ever logging the plaintext password or hash
 */
export async function resetUserPassword(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = resetPasswordSchema.safeParse({
    userId: formString(formData, "userId"),
    password: formString(formData, "password"),
  });
  if (!parsed.success) return actionError("invalidInput");
  const input = parsed.data;

  try {
    const newHash = hashPassword(input.password);
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [target] = await tx
        .select({ id: users.id, email: users.email, role: users.role })
        .from(users)
        .where(eq(users.id, input.userId))
        .limit(1);
      if (!target) return actionError("userNotFound");

      const now = new Date();
      await tx
        .update(users)
        .set({ passwordHash: newHash, updatedAt: now })
        .where(eq(users.id, target.id));

      await tx
        .update(allowlistEntries)
        .set({ passwordHash: newHash })
        .where(
          and(
            sql`lower(${allowlistEntries.email}) = lower(${target.email})`,
            sql`${allowlistEntries.status} <> 'revoked'`,
          ),
        );

      // Immediately revoke every active DB session for the target user.
      await tx.delete(sessions).where(eq(sessions.userId, target.id));

      await writeAudit(tx, {
        actorId: actor.id,
        action: "user.reset_password",
        entityType: "user",
        entityId: target.id,
        metadata: { email: target.email, role: target.role, sessionsRevoked: true },
      });

      return actionSuccess("passwordReset");
    });

    if (result.status === "success") revalidateUsers();
    return result;
  } catch (error) {
    console.error("resetUserPassword failed:", error);
    return actionError("unknown");
  }
}
