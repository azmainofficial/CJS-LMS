"use server";

import { revalidatePath } from "next/cache";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { enrollments, parentReportLinks } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { requireRole, requireTeacherBatch } from "@/lib/dal";
import {
  generateReportToken,
  hashReportToken,
  isReportLinkActive,
  reportLinkExpiry,
  type ParentReportLinkSummary,
} from "@/lib/parent-report";

const studentBatchSchema = z.object({
  studentId: z.uuid(),
  batchId: z.uuid(),
});

const linkIdSchema = z.uuid();

export type GenerateParentReportLinkResult =
  | { ok: true; url: string; link: ParentReportLinkSummary }
  | { ok: false; error: "invalidInput" | "notEnrolled" | "unknown" };

export type RevokeParentReportLinkResult =
  | { ok: true; linkId: string; alreadyRevoked: boolean }
  | { ok: false; error: "invalidInput" | "notFound" | "unknown" };

/**
 * v2.2 (docs/11) — Creates a fresh 180-day parent report link for one
 * (student, batch) pair. The raw token is returned exactly once in `url`
 * (`/report/<token>`); only its SHA-256 hex digest is stored.
 *
 * RBAC: admin or the teacher assigned to `batchId`; the student must have a
 * non-removed enrollment in that batch. Audited as `parent_report_link.create`.
 */
export async function generateParentReportLink(
  studentId: string,
  batchId: string,
): Promise<GenerateParentReportLinkResult> {
  const actor = await requireTeacherBatch(batchId);
  const parsed = studentBatchSchema.safeParse({ studentId, batchId });
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  const db = getDb();
  try {
    const [enrollment] = await db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.studentId, parsed.data.studentId),
          eq(enrollments.batchId, parsed.data.batchId),
          isNull(enrollments.removedAt),
        ),
      )
      .limit(1);
    if (!enrollment) return { ok: false, error: "notEnrolled" };

    const rawToken = generateReportToken();
    const tokenHash = hashReportToken(rawToken);
    const now = new Date();
    const expiresAt = reportLinkExpiry(now);

    const created = await db.transaction(async (tx) => {
      const [link] = await tx
        .insert(parentReportLinks)
        .values({
          studentId: parsed.data.studentId,
          batchId: parsed.data.batchId,
          tokenHash,
          createdBy: actor.id,
          expiresAt,
          createdAt: now,
        })
        .returning({
          id: parentReportLinks.id,
          createdAt: parentReportLinks.createdAt,
          expiresAt: parentReportLinks.expiresAt,
        });
      if (!link) throw new Error("parent report link insert returned no row");

      await writeAudit(tx, {
        actorId: actor.id,
        action: "parent_report_link.create",
        entityType: "parent_report_link",
        entityId: link.id,
        metadata: {
          studentId: parsed.data.studentId,
          batchId: parsed.data.batchId,
          expiresAt: link.expiresAt.toISOString(),
        },
      });
      return link;
    });

    revalidatePath(`/teacher/batches/${parsed.data.batchId}`);
    return {
      ok: true,
      url: `/report/${rawToken}`,
      link: {
        id: created.id,
        createdAt: created.createdAt.toISOString(),
        expiresAt: created.expiresAt.toISOString(),
      },
    };
  } catch (error) {
    console.error("generateParentReportLink failed:", error);
    return { ok: false, error: "unknown" };
  }
}

/**
 * Revokes one parent report link (sets `revoked_at` if still active).
 * RBAC: admin or the teacher of the link's batch. Audited as
 * `parent_report_link.revoke` only when this call actually revokes the link.
 */
export async function revokeParentReportLink(
  linkId: string,
): Promise<RevokeParentReportLinkResult> {
  // Require a staff role before validating input or revealing whether any link exists.
  await requireRole("teacher", "admin");

  const parsed = linkIdSchema.safeParse(linkId);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  const db = getDb();
  const [link] = await db
    .select({
      id: parentReportLinks.id,
      studentId: parentReportLinks.studentId,
      batchId: parentReportLinks.batchId,
      revokedAt: parentReportLinks.revokedAt,
    })
    .from(parentReportLinks)
    .where(eq(parentReportLinks.id, parsed.data))
    .limit(1);
  if (!link) return { ok: false, error: "notFound" };

  // Throws notFound for teachers who do not own the link's batch.
  const actor = await requireTeacherBatch(link.batchId);

  if (link.revokedAt) {
    return { ok: true, linkId: link.id, alreadyRevoked: true };
  }

  try {
    const now = new Date();
    const revoked = await db.transaction(async (tx) => {
      const updated = await tx
        .update(parentReportLinks)
        .set({ revokedAt: now })
        .where(and(eq(parentReportLinks.id, link.id), isNull(parentReportLinks.revokedAt)))
        .returning({ id: parentReportLinks.id });
      if (updated.length === 0) return false;

      await writeAudit(tx, {
        actorId: actor.id,
        action: "parent_report_link.revoke",
        entityType: "parent_report_link",
        entityId: link.id,
        metadata: {
          studentId: link.studentId,
          batchId: link.batchId,
        },
      });
      return true;
    });

    revalidatePath(`/teacher/batches/${link.batchId}`);
    return { ok: true, linkId: link.id, alreadyRevoked: !revoked };
  } catch (error) {
    console.error("revokeParentReportLink failed:", error);
    return { ok: false, error: "unknown" };
  }
}

/**
 * Lists the currently usable (not revoked, not expired) report links for one
 * student in one batch so teacher pages can pass `initialLinks` to the
 * parent link manager. Never contains tokens or token hashes.
 */
export async function listActiveParentReportLinks(
  studentId: string,
  batchId: string,
): Promise<ParentReportLinkSummary[]> {
  await requireTeacherBatch(batchId);
  const parsed = studentBatchSchema.safeParse({ studentId, batchId });
  if (!parsed.success) return [];

  const now = new Date();
  const rows = await getDb()
    .select({
      id: parentReportLinks.id,
      createdAt: parentReportLinks.createdAt,
      expiresAt: parentReportLinks.expiresAt,
      revokedAt: parentReportLinks.revokedAt,
    })
    .from(parentReportLinks)
    .where(
      and(
        eq(parentReportLinks.studentId, parsed.data.studentId),
        eq(parentReportLinks.batchId, parsed.data.batchId),
        isNull(parentReportLinks.revokedAt),
        gt(parentReportLinks.expiresAt, now),
      ),
    )
    .orderBy(desc(parentReportLinks.createdAt));

  return rows
    .filter((row) =>
      isReportLinkActive({ expiresAt: row.expiresAt, revokedAt: row.revokedAt }, now),
    )
    .map((row) => ({
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
    }));
}
