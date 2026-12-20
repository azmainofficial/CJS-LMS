import type { UserRole } from "@/db/schema";

export type RoleHome = "/student" | "/teacher" | "/admin";

/** The landing route for each role after sign-in. */
export function roleHome(role: UserRole): RoleHome {
  switch (role) {
    case "admin":
      return "/admin";
    case "teacher":
      return "/teacher";
    case "student":
      return "/student";
  }
}
