import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  jsonb,
  timestamp,
  uniqueIndex,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./auth";
import { missions } from "./curriculum";
import { miniActivityKind } from "./enums";

/**
 * v2.2 (docs/11) — Interactive mini-activities embedded in a mission.
 * v2.2 contract: at most ONE activity per mission (`mini_activities_mission_uq`).
 * `payload` is validated by Zod in `src/lib/mini-activities.ts` (bilingual,
 * server-graded); `position` is reserved for a future multi-activity upgrade.
 */
export const miniActivities = pgTable(
  "mini_activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    missionId: uuid("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    kind: miniActivityKind("kind").notNull(),
    titleEn: text("title_en").notNull(),
    titleBn: text("title_bn").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("mini_activities_mission_uq").on(t.missionId),
    check(
      "mini_activities_title_len_check",
      sql`char_length(${t.titleEn}) between 1 and 160 and char_length(${t.titleBn}) between 1 and 160`,
    ),
    check("mini_activities_position_check", sql`${t.position} >= 0`),
  ],
);

export const miniActivityAttempts = pgTable(
  "mini_activity_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    activityId: uuid("activity_id")
      .notNull()
      .references(() => miniActivities.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    passed: boolean("passed").notNull().default(false),
    attemptsCount: integer("attempts_count").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("mini_activity_attempts_activity_student_uq").on(t.activityId, t.studentId),
    index("mini_activity_attempts_student_idx").on(t.studentId),
    check("mini_activity_attempts_count_check", sql`${t.attemptsCount} >= 0`),
  ],
);

export type MiniActivity = typeof miniActivities.$inferSelect;
export type NewMiniActivity = typeof miniActivities.$inferInsert;
export type MiniActivityAttempt = typeof miniActivityAttempts.$inferSelect;
export type NewMiniActivityAttempt = typeof miniActivityAttempts.$inferInsert;
