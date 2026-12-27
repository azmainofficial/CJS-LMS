import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  smallint,
  boolean,
  jsonb,
  uniqueIndex,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./auth";
import { badges } from "./rewards";
import { missionStatus } from "./enums";

export const courses = pgTable(
  "courses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    titleEn: text("title_en").notNull(),
    titleBn: text("title_bn").notNull(),
    regionNameEn: text("region_name_en").notNull(),
    regionNameBn: text("region_name_bn").notNull(),
    descriptionEn: text("description_en").notNull().default(""),
    descriptionBn: text("description_bn").notNull().default(""),
    themeKey: text("theme_key").notNull().default("meadow"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("courses_slug_uq").on(t.slug)],
);

export const batches = pgTable(
  "batches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "restrict" }),
    name: text("name").notNull(), // e.g. "Robotics Sat 10:00"
    teacherId: uuid("teacher_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("batches_course_idx").on(t.courseId),
    index("batches_teacher_idx").on(t.teacherId),
  ],
);

export const enrollments = pgTable(
  "enrollments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => batches.id, { onDelete: "cascade" }),
    removedAt: timestamp("removed_at", { withTimezone: true }), // soft removal keeps history
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("enrollments_student_batch_uq").on(t.studentId, t.batchId),
    index("enrollments_batch_idx").on(t.batchId),
  ],
);

export const missions = pgTable(
  "missions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    position: integer("position").notNull(), // fixed order (D5)
    status: missionStatus("status").notNull().default("draft"),
    titleEn: text("title_en").notNull(),
    titleBn: text("title_bn").notNull(),
    storyIntroEn: text("story_intro_en").notNull().default(""),
    storyIntroBn: text("story_intro_bn").notNull().default(""),
    storyOutroEn: text("story_outro_en").notNull().default(""),
    storyOutroBn: text("story_outro_bn").notNull().default(""),
    physicalTaskEn: text("physical_task_en").notNull().default(""),
    physicalTaskBn: text("physical_task_bn").notNull().default(""),
    keyTakeawayEn: text("key_takeaway_en").notNull().default(""),
    keyTakeawayBn: text("key_takeaway_bn").notNull().default(""),
    xpReward: integer("xp_reward").notNull().default(50),
    badgeId: uuid("badge_id").references(() => badges.id, { onDelete: "set null" }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("missions_course_position_uq").on(t.courseId, t.position),
    index("missions_course_status_idx").on(t.courseId, t.status),
    check("missions_xp_check", sql`${t.xpReward} between 0 and 5000`),
  ],
);

export const theoryVideos = pgTable(
  "theory_videos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    missionId: uuid("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    youtubeVideoId: text("youtube_video_id").notNull(), // 11 chars, server-extracted
    durationSeconds: integer("duration_seconds").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("theory_videos_mission_uq").on(t.missionId), // exactly one video per mission (v1)
    check("theory_videos_duration_check", sql`${t.durationSeconds} between 1 and 7200`),
  ],
);

export const pausePoints = pgTable(
  "pause_points",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    videoId: uuid("video_id")
      .notNull()
      .references(() => theoryVideos.id, { onDelete: "cascade" }),
    position: smallint("position").notNull(),
    timestampSeconds: integer("timestamp_seconds").notNull(),
    promptEn: text("prompt_en").notNull(),
    promptBn: text("prompt_bn").notNull(),
    options: jsonb("options").$type<{ en: string; bn: string }[]>().notNull(),
    correctIndex: smallint("correct_index").notNull(),
    explanationEn: text("explanation_en"),
    explanationBn: text("explanation_bn"),
  },
  (t) => [
    uniqueIndex("pause_points_video_position_uq").on(t.videoId, t.position),
    check("pause_points_ts_check", sql`${t.timestampSeconds} >= 0`),
    check("pause_points_options_check", sql`jsonb_array_length(${t.options}) between 2 and 4`),
    check(
      "pause_points_index_check",
      sql`${t.correctIndex} >= 0 and ${t.correctIndex} < jsonb_array_length(${t.options})`,
    ),
  ],
);

export const quizzes = pgTable(
  "quizzes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    missionId: uuid("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    passPercent: smallint("pass_percent").notNull().default(70),
    shuffleQuestions: boolean("shuffle_questions").notNull().default(true),
    shuffleOptions: boolean("shuffle_options").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("quizzes_mission_uq").on(t.missionId),
    check("quizzes_pass_check", sql`${t.passPercent} between 1 and 100`),
  ],
);

export const quizQuestions = pgTable(
  "quiz_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    quizId: uuid("quiz_id")
      .notNull()
      .references(() => quizzes.id, { onDelete: "cascade" }),
    position: smallint("position").notNull(),
    promptEn: text("prompt_en").notNull(),
    promptBn: text("prompt_bn").notNull(),
    options: jsonb("options").$type<{ en: string; bn: string }[]>().notNull(),
    correctIndex: smallint("correct_index").notNull(),
    hintEn: text("hint_en").notNull().default(""),
    hintBn: text("hint_bn").notNull().default(""),
  },
  (t) => [
    uniqueIndex("quiz_questions_quiz_position_uq").on(t.quizId, t.position),
    check("quiz_questions_options_check", sql`jsonb_array_length(${t.options}) between 2 and 4`),
    check(
      "quiz_questions_index_check",
      sql`${t.correctIndex} >= 0 and ${t.correctIndex} < jsonb_array_length(${t.options})`,
    ),
  ],
);

export const missionSchedules = pgTable(
  "mission_schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => batches.id, { onDelete: "cascade" }),
    missionId: uuid("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    unlockAt: timestamp("unlock_at", { withTimezone: true }).notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("mission_schedules_batch_mission_uq").on(t.batchId, t.missionId),
    index("mission_schedules_unlock_at_idx").on(t.batchId, t.unlockAt),
  ],
);

export type Course = typeof courses.$inferSelect;
export type Batch = typeof batches.$inferSelect;
export type Enrollment = typeof enrollments.$inferSelect;
export type Mission = typeof missions.$inferSelect;
export type NewMission = typeof missions.$inferInsert;
export type TheoryVideo = typeof theoryVideos.$inferSelect;
export type PausePoint = typeof pausePoints.$inferSelect;
export type Quiz = typeof quizzes.$inferSelect;
export type QuizQuestion = typeof quizQuestions.$inferSelect;
export type MissionSchedule = typeof missionSchedules.$inferSelect;
