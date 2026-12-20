"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, ne, sql } from "drizzle-orm";
import { signIn, signOut } from "@/auth";
import { getDb } from "@/db";
import { allowlistEntries, sessions, users } from "@/db/schema";
import { isLocalDevAuthEnabled } from "@/lib/auth/local-dev";
import { normalizeEmail } from "@/lib/email";

/**
 * Starts the Google OAuth flow. Non-allowlisted accounts are rejected in the
 * `signIn` callback and land back on /sign-in?error=AccessDenied.
 * After success the root page redirects to the user's role home.
 */
export async function signInWithGoogleAction(): Promise<void> {
  await signIn("google", { redirectTo: "/" });
}

/**
 * Local development sign-in (NO Google OAuth required).
 * Hard-disabled outside `NODE_ENV === "development"` + `LOCAL_DEV_AUTH=true`.
 * Runs the exact same allowlist & active-user checks and creates a real
 * Auth.js database session so the full DAL / activation / RBAC flow is exercised.
 */
export async function signInLocalDevAction(formData: FormData): Promise<void> {
  if (!isLocalDevAuthEnabled()) {
    redirect("/sign-in?error=AccessDenied");
  }

  const rawEmail = formData.get("email");
  const email = normalizeEmail(typeof rawEmail === "string" ? rawEmail : "");
  if (!email) {
    redirect("/sign-in?error=AccessDenied");
  }

  const db = getDb();

  // Exact same allowlist gate as Google OAuth signIn callback.
  const [entry] = await db
    .select({ id: allowlistEntries.id, displayName: allowlistEntries.displayName })
    .from(allowlistEntries)
    .where(
      and(
        sql`lower(${allowlistEntries.email}) = ${email}`,
        ne(allowlistEntries.status, "revoked"),
      ),
    )
    .limit(1);

  if (!entry) {
    redirect("/sign-in?error=AccessDenied");
  }

  let [user] = await db
    .select({ id: users.id, isActive: users.isActive })
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);

  if (user && !user.isActive) {
    redirect("/sign-in?error=AccessDenied");
  }

  if (!user) {
    const [created] = await db
      .insert(users)
      .values({
        email,
        name: entry.displayName ?? email.split("@")[0],
        emailVerified: new Date(),
      })
      .returning({ id: users.id, isActive: users.isActive });
    user = created;
  }

  if (!user) {
    redirect("/sign-in?error=Generic");
  }

  const sessionToken = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  await db.insert(sessions).values({
    sessionToken,
    userId: user.id,
    expires,
  });

  const cookieStore = await cookies();
  cookieStore.set("authjs.session-token", sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
    expires,
  });

  redirect("/");
}

/** Deletes the database session and returns to /sign-in. */
export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/sign-in" });
}
