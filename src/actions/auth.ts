"use server";

import { signIn, signOut } from "@/auth";

/**
 * Starts the Google OAuth flow. Non-allowlisted accounts are rejected in the
 * `signIn` callback and land back on /sign-in?error=AccessDenied.
 * After success the root page redirects to the user's role home.
 */
export async function signInWithGoogleAction(): Promise<void> {
  await signIn("google", { redirectTo: "/" });
}

/** Deletes the database session and returns to /sign-in. */
export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/sign-in" });
}
