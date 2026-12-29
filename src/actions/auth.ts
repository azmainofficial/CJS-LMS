"use server";

import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, ne, sql } from "drizzle-orm";
import { signIn } from "@/auth";
import { getDb } from "@/db";
import { allowlistEntries, sessions, users } from "@/db/schema";
import { isLocalDevAuthEnabled } from "@/lib/auth/local-dev";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { normalizeEmail } from "@/lib/email";
import { clientIpFromHeaders } from "@/lib/parent-report";
import { RATE_LIMIT_RULES, buildRateLimitKey, consumeRateLimit } from "@/lib/rate-limit";

// Lazily generated dummy scrypt hash so rejected lookups still run constant-time
// password work, preventing timing and error-code allowlist enumeration.
let dummyPasswordHash: string | null = null;
function getDummyPasswordHash(): string {
  if (!dummyPasswordHash) {
    dummyPasswordHash = hashPassword(randomBytes(24).toString("hex"));
  }
  return dummyPasswordHash;
}

function getSessionCookieConfig(): { name: string; secure: boolean } {
  const isHttps =
    process.env.NODE_ENV === "production" ||
    (process.env.AUTH_URL ?? "").startsWith("https://");
  return {
    name: isHttps ? "__Secure-authjs.session-token" : "authjs.session-token",
    secure: isHttps,
  };
}

/**
 * Starts the Google OAuth flow. Non-allowlisted accounts are rejected in the
 * `signIn` callback and land back on /sign-in?error=AccessDenied.
 */
export async function signInWithGoogleAction(): Promise<void> {
  await signIn("google", { redirectTo: "/" });
}

/**
 * Closed-allowlist Email + Password sign-in (works on Vercel without Google Cloud OAuth).
 * - Rate-limited per IP (10 attempts / 15 min)
 * - Strictly gated by Admin allowlist (no public self-signup)
 * - Constant-time scrypt password verification
 * - Issues a real Auth.js database session cookie (`__Secure-authjs.session-token` on HTTPS)
 */
export async function signInWithPasswordAction(formData: FormData): Promise<void> {
  const rawEmail = formData.get("email");
  const rawPassword = formData.get("password");
  const email = normalizeEmail(typeof rawEmail === "string" ? rawEmail : "");
  const password = typeof rawPassword === "string" ? rawPassword : "";

  if (!email || !password) {
    redirect("/sign-in?error=InvalidCredentials");
  }

  const db = getDb();
  const headerStore = await headers();
  const clientIp = clientIpFromHeaders((name) => headerStore.get(name));
  const [ipRate, pairRate] = await Promise.all([
    consumeRateLimit(
      db,
      buildRateLimitKey("pwd-login", clientIp),
      RATE_LIMIT_RULES.passwordSignIn,
    ),
    consumeRateLimit(
      db,
      buildRateLimitKey("pwd-login-pair", `${clientIp}:${email}`),
      RATE_LIMIT_RULES.passwordSignIn,
    ),
  ]);
  if (!ipRate.allowed || !pairRate.allowed) {
    redirect("/sign-in?error=RateLimited");
  }

  const [entry] = await db
    .select({
      id: allowlistEntries.id,
      displayName: allowlistEntries.displayName,
      passwordHash: allowlistEntries.passwordHash,
    })
    .from(allowlistEntries)
    .where(
      and(
        sql`lower(${allowlistEntries.email}) = ${email}`,
        ne(allowlistEntries.status, "revoked"),
      ),
    )
    .limit(1);

  let [user] = entry
    ? await db
        .select({
          id: users.id,
          isActive: users.isActive,
          passwordHash: users.passwordHash,
        })
        .from(users)
        .where(sql`lower(${users.email}) = ${email}`)
        .limit(1)
    : [undefined];

  const isEligible = Boolean(entry) && (!user || user.isActive);
  const storedHash = isEligible ? (user?.passwordHash ?? entry?.passwordHash ?? null) : null;
  // Always run scrypt verification and return a single generic InvalidCredentials error
  // so non-allowlisted / deactivated emails cannot be enumerated.
  const passwordValid = verifyPassword(password, storedHash ?? getDummyPasswordHash());
  if (!isEligible || !storedHash || !passwordValid || !entry) {
    redirect("/sign-in?error=InvalidCredentials");
  }

  if (!user) {
    const [created] = await db
      .insert(users)
      .values({
        email,
        name: entry.displayName ?? email.split("@")[0],
        passwordHash: entry.passwordHash,
        emailVerified: new Date(),
      })
      .returning({
        id: users.id,
        isActive: users.isActive,
        passwordHash: users.passwordHash,
      });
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

  const cookieCfg = getSessionCookieConfig();
  const cookieStore = await cookies();
  cookieStore.set(cookieCfg.name, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieCfg.secure,
    path: "/",
    expires,
  });

  redirect("/");
}

/**
 * Local development quick-switch sign-in (hard-disabled in production).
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

/** Deletes the database session and clears session cookies, then returns to /sign-in. */
export async function signOutAction(): Promise<void> {
  const cookieStore = await cookies();
  const token =
    cookieStore.get("__Secure-authjs.session-token")?.value ??
    cookieStore.get("authjs.session-token")?.value;

  if (token) {
    try {
      await getDb().delete(sessions).where(eq(sessions.sessionToken, token));
    } catch {
      // ignore DB cleanup error on sign-out
    }
  }

  cookieStore.delete("__Secure-authjs.session-token");
  cookieStore.delete("authjs.session-token");
  redirect("/sign-in");
}
