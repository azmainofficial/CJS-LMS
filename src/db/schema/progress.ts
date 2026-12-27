import {
  pgTable,
  uuid,
  integer,
  smallint,
  boolean,
  text,
  jsonb,
  timestamp,
  date,
  uniqueIndex,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./auth";
import { missions, theoryVideos, pausePoints, quizzes, batches } from "./curriculum";
import {
  missionProgressStatus,
  submissionStatus,
  mediaKind,
  mediaStatus,
  attendanceStatus,
  xpReason,
} from "./enums";

export const studentMissionState = pgTable(
  "student_mission_state",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    missionId: uuid("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    status: missionProgressStatus("status").notNull().default("locked"),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }),
    unlockedBy: uuid("unlocked_by").references(() => users.id, { onDelete: "set null" }), // null = auto
    completedAt: timestamp("completed_at", { withTimezone: true }),
    approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("sms_student_mission_uq").on(t.studentId, t.missionId),
    index("sms_student_status_idx").on(t.studentId, t.status),
    index("sms_mission_idx").on(t.missionId),
  ],
);

export const videoProgress = pgTable(
  "video_progress",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    videoId: uuid("video_id")
      .notNull()
      .references(() => theoryVideos.id, { onDelete: "cascade" }),
    maxWatchedSeconds: integer("max_watched_seconds").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    heartbeatAt: timestamp("heartbeat_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("video_progress_student_video_uq").on(t.studentId, t.videoId),
    check("video_progress_seconds_check", sql`${t.maxWatchedSeconds} >= 0`),
  ],
);

export const pausePointAnswers = pgTable(
  "pause_point_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    pausePointId: uuid("pause_point_id")
      .notNull()
      .references(() => pausePoints.id, { onDelete: "cascade" }),
    attempts: smallint("attempts").notNull().default(1),
    answeredCorrectlyAt: timestamp("answered_correctly_at", { withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex("ppa_student_point_uq").on(t.studentId, t.pausePointId)],
);

export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    quizId: uuid("quiz_id")
      .notNull()
      .references(() => quizzes.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    attemptNumber: integer("attempt_number").notNull(),
    presented: jsonb("presented")
      .$type<{ questionId: string; optionOrder: number[] }[]>()
      .notNull(),
    answers: jsonb("answers").$type<{ questionId: string; selectedIndex: number }[]>(),
    scorePercent: smallint("score_percent"),
    passed: boolean("passed").notNull().default(false),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("quiz_attempts_number_uq").on(t.quizId, t.studentId, t.attemptNumber),
    index("quiz_attempts_student_quiz_idx").on(t.studentId, t.quizId),
  ],
);

export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    missionId: uuid("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    attemptNumber: integer("attempt_number").notNull(),
    textAnswer: text("text_answer").notNull(),
    status: submissionStatus("status").notNull().default("submitted"),
    marks: smallint("marks"),
    feedback: text("feedback"),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("submissions_attempt_uq").on(t.missionId, t.studentId, t.attemptNumber),
    index("submissions_student_mission_idx").on(t.studentId, t.missionId),
    index("submissions_status_idx").on(t.status),
    check("submissions_text_len_check", sql`char_length(${t.textAnswer}) between 1 and 2000`),
    check("submissions_marks_check", sql`${t.marks} is null or ${t.marks} between 0 and 100`),
  ],
);

export const submissionMedia = pgTable(
  "submission_media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    missionId: uuid("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    submissionId: uuid("submission_id").references(() => submissions.id, { onDelete: "cascade" }),
    kind: mediaKind("kind").notNull(),
    status: mediaStatus("status").notNull().default("pending"),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    backedUpAt: timestamp("backed_up_at", { withTimezone: true }),
    storageDeletedAt: timestamp("storage_deleted_at", { withTimezone: true }),
  },
  (t) => [
    index("submission_media_student_mission_idx").on(t.studentId, t.missionId),
    index("submission_media_submission_idx").on(t.submissionId),
    check("submission_media_size_check", sql`${t.sizeBytes} > 0`),
  ],
);

export const attendance = pgTable(
  "attendance",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => batches.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    classDate: date("class_date", { mode: "string" }).notNull(),
    status: attendanceStatus("status").notNull(),
    markedBy: uuid("marked_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("attendance_batch_student_date_uq").on(t.batchId, t.studentId, t.classDate),
    index("attendance_student_idx").on(t.studentId),
  ],
);

export const xpEvents = pgTable(
  "xp_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    reason: xpReason("reason").notNull(),
    refId: uuid("ref_id"), // missionId for mission_approved
    awardedBy: uuid("awarded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // D1: one XP award per reason+ref per student. Postgres allows multiple NULL refs.
    uniqueIndex("xp_events_once_uq").on(t.studentId, t.reason, t.refId),
    index("xp_events_student_idx").on(t.studentId, t.createdAt),
    // v2.2: weekly per-batch leaderboard aggregation (docs/11).
    index("xp_events_created_idx").on(t.createdAt),
    check("xp_events_amount_check", sql`${t.amount} > 0`),
  ],
);

export type StudentMissionState = typeof studentMissionState.$inferSelect;
export type VideoProgress = typeof videoProgress.$inferSelect;
export type QuizAttempt = typeof quizAttempts.$inferSelect;
export type Submission = typeof submissions.$inferSelect;
export type SubmissionMedia = typeof submissionMedia.$inferSelect;
export type Attendance = typeof attendance.$inferSelect;
export type XpEvent = typeof xpEvents.$inferSelect;
