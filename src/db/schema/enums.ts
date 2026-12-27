import { pgEnum } from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["admin", "teacher", "student"]);
export const allowlistStatus = pgEnum("allowlist_status", ["invited", "accepted", "revoked"]);
export const missionStatus = pgEnum("mission_status", ["draft", "published"]);
export const missionProgressStatus = pgEnum("mission_progress_status", [
  "locked",
  "available",
  "completed",
]);
export const submissionStatus = pgEnum("submission_status", [
  "submitted",
  "approved",
  "revision_requested",
]);
export const mediaKind = pgEnum("media_kind", ["photo", "video"]);
export const mediaStatus = pgEnum("media_status", ["pending", "ready"]);
export const attendanceStatus = pgEnum("attendance_status", ["present", "absent"]);
export const xpReason = pgEnum("xp_reason", ["mission_approved", "teacher_bonus"]);
export const coinReason = pgEnum("coin_reason", [
  "mission_approved",
  "first_try_quiz",
  "teacher_award",
  "shop_purchase",
]);
export const avatarItemSource = pgEnum("avatar_item_source", ["purchase", "gift", "level"]);
export const badgeCategory = pgEnum("badge_category", ["milestone", "teacher"]);
export const notificationType = pgEnum("notification_type", [
  "mission_unlocked",
  "submission_approved",
  "revision_requested",
  "badge_awarded",
  "coins_awarded",
  "item_gifted",
]);
// v2.2 (docs/11): fixed preset sticker catalog — no free-text reactions.
export const reactionSticker = pgEnum("reaction_sticker", [
  "clap",
  "rocket",
  "bulb",
  "robot",
  "star",
  "fire",
  "trophy",
  "heart",
]);
// v2.2 (docs/11): interactive mini-activity types inside a mission.
export const miniActivityKind = pgEnum("mini_activity_kind", [
  "matching",
  "sequencing",
  "label_picture",
]);

export type UserRole = (typeof userRole.enumValues)[number];
export type AllowlistStatus = (typeof allowlistStatus.enumValues)[number];
export type MissionStatus = (typeof missionStatus.enumValues)[number];
export type MissionProgressStatus = (typeof missionProgressStatus.enumValues)[number];
export type SubmissionStatus = (typeof submissionStatus.enumValues)[number];
export type MediaKind = (typeof mediaKind.enumValues)[number];
export type MediaStatus = (typeof mediaStatus.enumValues)[number];
export type AttendanceStatus = (typeof attendanceStatus.enumValues)[number];
export type XpReason = (typeof xpReason.enumValues)[number];
export type CoinReason = (typeof coinReason.enumValues)[number];
export type AvatarItemSource = (typeof avatarItemSource.enumValues)[number];
export type BadgeCategory = (typeof badgeCategory.enumValues)[number];
export type NotificationType = (typeof notificationType.enumValues)[number];
export type ReactionSticker = (typeof reactionSticker.enumValues)[number];
export type MiniActivityKind = (typeof miniActivityKind.enumValues)[number];
