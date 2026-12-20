import "server-only";

/**
 * Local-only dev sign-in switch.
 * Hard-locked to `NODE_ENV === "development"` AND explicit `LOCAL_DEV_AUTH=true`.
 * Never enabled in production builds or on Vercel.
 */
export function isLocalDevAuthEnabled(): boolean {
  return process.env.NODE_ENV === "development" && process.env.LOCAL_DEV_AUTH === "true";
}

export const LOCAL_DEV_DEMO_ACCOUNTS = [
  { email: "admin@local.test", role: "admin" as const, displayName: "Local Admin" },
  { email: "teacher@local.test", role: "teacher" as const, displayName: "Local Teacher" },
  { email: "student@local.test", role: "student" as const, displayName: "Local Student" },
] as const;
