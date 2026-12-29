import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { and, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { authConfig } from "@/auth.config";
import {
  accounts,
  allowlistEntries,
  sessions,
  users,
  verificationTokens,
} from "@/db/schema";
import { resolveAuthSecret } from "@/lib/auth-secret";
import { normalizeEmail } from "@/lib/email";

/**
 * Auth.js v5 (NextAuth) setup — docs/08-v1-architecture-blueprint.md §2.
 *
 * - Google Sign-In only; database sessions via the Drizzle adapter (D9).
 * - The allowlist gate lives in `callbacks.signIn` (runs BEFORE the adapter
 *   creates any user/session row). Returning false yields `?error=AccessDenied`.
 * - Lazy initialization: the config function runs per request so `getDb()` is
 *   never evaluated at build time when env vars are absent.
 * - Roles and deactivation are enforced fresh in the DAL on every request.
 */
export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const hasGoogleOAuth = Boolean(
    process.env.AUTH_GOOGLE_ID?.trim() &&
      process.env.AUTH_GOOGLE_SECRET?.trim() &&
      !process.env.AUTH_GOOGLE_ID.includes("local-dev-placeholder"),
  );

  return {
    ...authConfig,
    // Fail closed in production; never reuse SUPABASE_JWT_SECRET for Auth.js.
    secret: resolveAuthSecret(),
    trustHost: true,
    adapter: DrizzleAdapter(getDb(), {
      usersTable: users,
      accountsTable: accounts,
      sessionsTable: sessions,
      verificationTokensTable: verificationTokens,
    }),
    session: { strategy: "database" },
    providers: hasGoogleOAuth ? [Google] : [],
    callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return false;

      const email = normalizeEmail(user.email ?? "");
      if (!email) return false;

      // Google sends `email_verified`; fail closed unless explicitly true.
      const emailVerified = (profile as { email_verified?: boolean } | undefined)?.email_verified;
      if (emailVerified !== true) return false;

      const db = getDb();

      // Active (non-revoked) allowlist entry is required.
      const [entry] = await db
        .select({ id: allowlistEntries.id })
        .from(allowlistEntries)
        .where(
          and(
            sql`lower(${allowlistEntries.email}) = ${email}`,
            ne(allowlistEntries.status, "revoked"),
          ),
        )
        .limit(1);
      if (!entry) return false;

      // A deactivated user keeps their allowlist row but must not sign in.
      const [existingUser] = await db
        .select({ isActive: users.isActive })
        .from(users)
        .where(sql`lower(${users.email}) = ${email}`)
        .limit(1);
      if (existingUser && !existingUser.isActive) return false;

      return true;
    },

    session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
      }
      return session;
    },
  },
  };
});
