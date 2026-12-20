import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/dal";
import { roleHome } from "@/lib/rbac";

/**
 * Root route: role-aware redirect (docs/08 §3).
 * Signed-out visitors go to /sign-in; signed-in users go to their role home.
 */
export default async function HomePage() {
  const user = await getSessionUser();
  redirect(user ? roleHome(user.role) : "/sign-in");
}
