import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  uniqueIndex,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./auth";
import { batches, missions } from "./curriculum";
import { reactionSticker } from "./enums";

/**
 * v2.2 (docs/11) — Per-batch safe social: opt-in leaderboard, class team
 * goals and preset sticker reactions. All tables are batch-scoped; missing
 * `batch_settings` rows mean leaderboard OFF and reactions ON.
 */
export const batchSettings = pgTable("batch_settings", {
  batchId: uuid("batch_id")
    .primaryKey()
    .references(() => batches.id, { onDelete: "cascade" }),
  leaderboardEnabled: boolean("leaderboard_enabled").notNull().default(false),
  reactionsEnabled: boolean("reactions_enabled").notNull().default(true),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const teamGoals = pgTable(
  "team_goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => batches.id, { onDelete: "cascade" }),
    titleEn: text("title_en").notNull(),
    titleBn: text("title_bn").notNull(),
    targetChapters: integer("target_chapters").notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("team_goals_batch_created_idx").on(t.batchId, t.createdAt),
    check("team_goals_target_check", sql`${t.targetChapters} between 1 and 1000`),
    check(
      "team_goals_title_len_check",
      sql`char_length(${t.titleEn}) between 1 and 160 and char_length(${t.titleBn}) between 1 and 160`,
    ),
  ],
);

export const studentReactions = pgTable(
  "student_reactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => batches.id, { onDelete: "cascade" }),
    fromStudentId: uuid("from_student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    toStudentId: uuid("to_student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    missionId: uuid("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    sticker: reactionSticker("sticker").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // One sticker per giver -> receiver -> chapter; re-sending updates the sticker.
    uniqueIndex("student_reactions_from_to_mission_uq").on(
      t.fromStudentId,
      t.toStudentId,
      t.missionId,
    ),
    index("student_reactions_batch_created_idx").on(t.batchId, t.createdAt),
    index("student_reactions_to_idx").on(t.toStudentId, t.missionId),
    check("student_reactions_not_self_check", sql`${t.fromStudentId} <> ${t.toStudentId}`),
  ],
);

export type BatchSettings = typeof batchSettings.$inferSelect;
export type TeamGoal = typeof teamGoals.$inferSelect;
export type StudentReaction = typeof studentReactions.$inferSelect;
export type NewStudentReaction = typeof studentReactions.$inferInsert;
