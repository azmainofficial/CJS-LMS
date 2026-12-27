import {
  pgTable,
  uuid,
  text,
  timestamp,
  uniqueIndex,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./auth";
import { batches, courses } from "./curriculum";

/**
 * v2.2 (docs/11) — Parent Progress Reports & Course Certificates.
 * Parent links are scoped to one (student, batch) pair: attendance is per
 * batch and so is the course progress a teacher shares. Only the SHA-256 hex
 * digest of a 32-byte random token is stored; the raw token is returned once.
 */
export const parentReportLinks = pgTable(
  "parent_report_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => batches.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(), // lowercase hex SHA-256 of the raw token
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("parent_report_links_token_hash_uq").on(t.tokenHash),
    index("parent_report_links_student_batch_idx").on(t.studentId, t.batchId),
    check("parent_report_links_token_hash_len_check", sql`char_length(${t.tokenHash}) = 64`),
    check("parent_report_links_expiry_check", sql`${t.expiresAt} > ${t.createdAt}`),
  ],
);

export const certificates = pgTable(
  "certificates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    serial: text("serial").notNull(), // public verification code, e.g. CRJ-2026-A7K2M9
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("certificates_student_course_uq").on(t.studentId, t.courseId),
    uniqueIndex("certificates_serial_uq").on(t.serial),
    index("certificates_course_idx").on(t.courseId),
    check("certificates_serial_format_check", sql`${t.serial} ~ '^CRJ-[0-9]{4}-[A-Z0-9]{6}$'`),
  ],
);

export type ParentReportLink = typeof parentReportLinks.$inferSelect;
export type NewParentReportLink = typeof parentReportLinks.$inferInsert;
export type Certificate = typeof certificates.$inferSelect;
export type NewCertificate = typeof certificates.$inferInsert;
