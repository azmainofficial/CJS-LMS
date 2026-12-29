/**
 * Client-safe server-action result contract. Actions return a code; the
 * `ActionForm` client component translates it via `AdminAction.errors.*` /
 * `AdminAction.success.*` so every message stays bilingual (EN/BN).
 */

export const ACTION_ERROR_CODES = [
  "invalidInput",
  "alreadyAllowlisted",
  "entryNotFound",
  "alreadyRevoked",
  "userNotFound",
  "cannotDeactivateSelf",
  "cannotChangeOwnRole",
  "courseNotFound",
  "slugTaken",
  "batchNotFound",
  "teacherNotFound",
  "studentNotFound",
  "studentInactive",
  "alreadyEnrolled",
  "enrollmentNotFound",
  "notAllowlisted",
  "unknown",
] as const;
export type ActionErrorCode = (typeof ACTION_ERROR_CODES)[number];

export const ACTION_SUCCESS_CODES = [
  "invited",
  "entryUpdated",
  "revoked",
  "reminderReady",
  "userUpdated",
  "roleUpdated",
  "passwordReset",
  "deactivated",
  "reactivated",
  "courseCreated",
  "courseUpdated",
  "batchCreated",
  "batchRenamed",
  "teacherAssigned",
  "studentEnrolled",
  "studentRemoved",
] as const;
export type ActionSuccessCode = (typeof ACTION_SUCCESS_CODES)[number];

export type ActionState =
  | { status: "idle" }
  | { status: "success"; code: ActionSuccessCode }
  | { status: "error"; code: ActionErrorCode };

export const IDLE_ACTION_STATE: ActionState = { status: "idle" };

export function actionError(code: ActionErrorCode): ActionState {
  return { status: "error", code };
}

export function actionSuccess(code: ActionSuccessCode): ActionState {
  return { status: "success", code };
}
