import "server-only";

import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Database, DbTransaction } from "@/db";
import {
  batches,
  certificates,
  enrollments,
  missions,
  studentMissionState,
} from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { todayInSchoolTimezone } from "@/lib/dates";
import { isUuid } from "@/lib/uuid";

/**
 * v2.2 (docs/11) — Course certificate serials, eligibility and issuance.
 *
 * Serial format (matches the DB CHECK): `CRJ-<4-digit year>-<6 chars>`, where
 * the random alphabet excludes the easily confused characters I, O, 0 and 1.
 */

export const CERTIFICATE_SERIAL_PREFIX = "CRJ";
/** Uppercase letters/digits without I, O, 0, 1 (32 unambiguous symbols). */
export const CERTIFICATE_SERIAL_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CERTIFICATE_RANDOM_LENGTH = 6;
export const CERTIFICATE_SERIAL_PATTERN = /^CRJ-[0-9]{4}-[A-Z0-9]{6}$/;
/** Maximum number of serial-generation attempts on a serial collision. */
export const CERTIFICATE_MAX_SERIAL_ATTEMPTS = 5;

export type CertificateWriter = Database | DbTransaction;

export interface IssuedCertificateSummary {
  id: string;
  serial: string;
  issuedAt: Date;
}

export interface IssueCertificateParams {
  studentId: string;
  courseId: string;
  actorId: string;
}

export interface IssueCertificateOptions {
  /** Fixed issuance instant (defaults to `new Date()`). */
  now?: Date;
  /** Injectable serial generator (used by unit tests to force collisions). */
  generateSerial?: (now: Date) => string;
}

export interface IssueCertificateResult {
  issued: boolean;
  certificate?: IssuedCertificateSummary;
}

/** Uniform random index in `[0, bound)` using rejection sampling (no modulo bias). */
function randomAlphabetIndex(bound: number): number {
  const limit = Math.floor(256 / bound) * bound;
  const buffer = new Uint8Array(1);
  for (;;) {
    globalThis.crypto.getRandomValues(buffer);
    if (buffer[0] < limit) return buffer[0] % bound;
  }
}

/** Trims and uppercases a user-entered serial before validation/lookup. */
export function normalizeCertificateSerial(serial: string): string {
  return serial.trim().toUpperCase();
}

/** True when `serial` exactly matches `^CRJ-[0-9]{4}-[A-Z0-9]{6}$`. */
export function isValidCertificateSerial(serial: string): boolean {
  return CERTIFICATE_SERIAL_PATTERN.test(serial);
}

/**
 * Public verification only ever shows the holder's first name: the first
 * whitespace-delimited token of `displayName` when it is non-empty, otherwise
 * the first token of `name`. Never returns anything beyond that token.
 */
export function firstNameForCertificate(
  displayName: string | null | undefined,
  name: string | null | undefined,
): string {
  const preferred = (displayName ?? "").trim();
  const fallback = (name ?? "").trim();
  const source = preferred.length > 0 ? preferred : fallback;
  if (source.length === 0) return "";
  return source.split(/\s+/)[0] ?? "";
}

/**
 * Generates a certificate serial with the current school-timezone year
 * (`APP_TIMEZONE`, default `Asia/Dhaka`). Injectable `pickIndex` keeps unit
 * tests deterministic.
 */
export function generateCertificateSerial(
  now: Date = new Date(),
  pickIndex: (bound: number) => number = randomAlphabetIndex,
  timeZone: string = process.env.APP_TIMEZONE || "Asia/Dhaka",
): string {
  const year = todayInSchoolTimezone(now, timeZone).slice(0, 4);
  let suffix = "";
  for (let i = 0; i < CERTIFICATE_RANDOM_LENGTH; i += 1) {
    const index = pickIndex(CERTIFICATE_SERIAL_ALPHABET.length);
    suffix += CERTIFICATE_SERIAL_ALPHABET.charAt(index);
  }
  return `${CERTIFICATE_SERIAL_PREFIX}-${year}-${suffix}`;
}

/**
 * Pure eligibility rule: a course needs at least one published mission and the
 * student must have completed every published mission of that course.
 */
export function isCertificateEligible(
  publishedMissionIds: readonly string[],
  completedMissionIds: readonly string[],
): boolean {
  if (publishedMissionIds.length === 0) return false;
  const completed = new Set(completedMissionIds);
  return publishedMissionIds.every((missionId) => completed.has(missionId));
}

/**
 * Issues a course certificate if the student is eligible, inside the caller's
 * DB handle / transaction (idempotent; safe to call repeatedly or from the
 * teacher approval transaction in v2.2 Phase 2).
 *
 * Collisions are handled with `ON CONFLICT DO NOTHING` (never raising inside a
 * transaction) and up to 5 fresh serials are attempted. Only newly inserted
 * certificates write the `certificate.issue` audit row.
 */
export async function issueCourseCertificateIfEligible(
  writer: CertificateWriter,
  params: IssueCertificateParams,
  options: IssueCertificateOptions = {},
): Promise<IssueCertificateResult> {
  const { studentId, courseId, actorId } = params;
  if (!isUuid(studentId) || !isUuid(courseId)) return { issued: false };

  const [existing] = await writer
    .select({ id: certificates.id })
    .from(certificates)
    .where(and(eq(certificates.studentId, studentId), eq(certificates.courseId, courseId)))
    .limit(1);
  if (existing) return { issued: false };

  const published = await writer
    .select({ id: missions.id })
    .from(missions)
    .where(and(eq(missions.courseId, courseId), eq(missions.status, "published")));
  if (published.length === 0) return { issued: false };

  const publishedIds = published.map((mission) => mission.id);
  const completedRows = await writer
    .select({ missionId: studentMissionState.missionId })
    .from(studentMissionState)
    .where(
      and(
        eq(studentMissionState.studentId, studentId),
        eq(studentMissionState.status, "completed"),
        inArray(studentMissionState.missionId, publishedIds),
      ),
    );

  if (
    !isCertificateEligible(
      publishedIds,
      completedRows.map((row) => row.missionId),
    )
  ) {
    return { issued: false };
  }

  const issuedAt = options.now ?? new Date();
  const makeSerial = options.generateSerial ?? ((at: Date) => generateCertificateSerial(at));

  for (let attempt = 0; attempt < CERTIFICATE_MAX_SERIAL_ATTEMPTS; attempt += 1) {
    const serial = makeSerial(issuedAt);
    const [inserted] = await writer
      .insert(certificates)
      .values({ studentId, courseId, serial, issuedAt })
      .onConflictDoNothing()
      .returning({
        id: certificates.id,
        serial: certificates.serial,
        issuedAt: certificates.issuedAt,
      });

    if (inserted) {
      await writeAudit(writer, {
        actorId,
        action: "certificate.issue",
        entityType: "certificate",
        entityId: inserted.id,
        metadata: { studentId, courseId, serial: inserted.serial },
      });
      return { issued: true, certificate: inserted };
    }

    // The conflict was either a concurrent issuance for this exact
    // (student, course) pair (stop) or a serial collision (retry).
    const [raced] = await writer
      .select({ id: certificates.id })
      .from(certificates)
      .where(and(eq(certificates.studentId, studentId), eq(certificates.courseId, courseId)))
      .limit(1);
    if (raced) return { issued: false };
  }

  return { issued: false };
}

/**
 * Best-effort lazy self-heal for `/student/certificates`: checks every course
 * the student is actively enrolled in and issues any missing certificates.
 * Returns how many certificates were newly issued.
 */
export async function selfHealStudentCertificates(
  db: Database,
  studentId: string,
): Promise<number> {
  if (!isUuid(studentId)) return 0;

  const rows = await db
    .selectDistinct({ courseId: batches.courseId })
    .from(enrollments)
    .innerJoin(batches, eq(enrollments.batchId, batches.id))
    .where(and(eq(enrollments.studentId, studentId), isNull(enrollments.removedAt)));

  let issuedCount = 0;
  for (const row of rows) {
    try {
      const result = await issueCourseCertificateIfEligible(db, {
        studentId,
        courseId: row.courseId,
        actorId: studentId,
      });
      if (result.issued) issuedCount += 1;
    } catch (error) {
      console.error("selfHealStudentCertificates failed for course:", row.courseId, error);
    }
  }
  return issuedCount;
}
