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
import { avatarItemSource, badgeCategory, coinReason } from "./enums";

export const badges = pgTable(
  "badges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(), // stable, never renamed
    category: badgeCategory("category").notNull(),
    titleEn: text("title_en").notNull(),
    titleBn: text("title_bn").notNull(),
    descriptionEn: text("description_en").notNull().default(""),
    descriptionBn: text("description_bn").notNull().default(""),
    iconKey: text("icon_key").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [uniqueIndex("badges_code_uq").on(t.code)],
);

export const studentBadges = pgTable(
  "student_badges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    badgeId: uuid("badge_id")
      .notNull()
      .references(() => badges.id, { onDelete: "restrict" }),
    awardedBy: uuid("awarded_by").references(() => users.id, { onDelete: "set null" }),
    note: text("note"),
    awardedAt: timestamp("awarded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("student_badges_once_uq").on(t.studentId, t.badgeId),
    index("student_badges_student_idx").on(t.studentId),
    check("student_badges_note_len_check", sql`${t.note} is null or char_length(${t.note}) <= 200`),
  ],
);

export const coinEvents = pgTable(
  "coin_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(), // positive = earn, negative = spend
    reason: coinReason("reason").notNull(),
    refId: text("ref_id"), // missionId / quizId / itemId / awardId
    awardedBy: uuid("awarded_by").references(() => users.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("coin_events_learning_once_uq")
      .on(t.studentId, t.reason, t.refId)
      .where(sql`${t.refId} is not null and ${t.reason} in ('mission_approved', 'first_try_quiz')`),
    index("coin_events_student_idx").on(t.studentId, t.createdAt),
    check("coin_events_nonzero_check", sql`${t.amount} <> 0`),
  ],
);

export const studentAvatarItems = pgTable(
  "student_avatar_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemId: text("item_id").notNull(),
    source: avatarItemSource("source").notNull().default("purchase"),
    awardedBy: uuid("awarded_by").references(() => users.id, { onDelete: "set null" }),
    note: text("note"),
    acquiredAt: timestamp("acquired_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("student_avatar_items_once_uq").on(t.studentId, t.itemId),
    index("student_avatar_items_student_idx").on(t.studentId),
  ],
);

export type Badge = typeof badges.$inferSelect;
export type StudentBadge = typeof studentBadges.$inferSelect;
export type CoinEvent = typeof coinEvents.$inferSelect;
export type StudentAvatarItem = typeof studentAvatarItems.$inferSelect;
