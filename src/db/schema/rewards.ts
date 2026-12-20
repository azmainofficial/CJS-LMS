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
import { badgeCategory } from "./enums";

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

export type Badge = typeof badges.$inferSelect;
export type StudentBadge = typeof studentBadges.$inferSelect;
