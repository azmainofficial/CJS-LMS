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
export const xpReason = pgEnum("xp_reason", ["mission_approved"]); // extend per phase
export const badgeCategory = pgEnum("badge_category", ["milestone", "teacher"]);
export const notificationType = pgEnum("notification_type", [
  "mission_unlocked",
  "submission_approved",
  "revision_requested",
  "badge_awarded",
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
export type BadgeCategory = (typeof badgeCategory.enumValues)[number];
export type NotificationType = (typeof notificationType.enumValues)[number];
