import type { NextAuthConfig } from "next-auth";

/**
 * Shared, edge-safe Auth.js subset (docs/08-v1-architecture-blueprint.md §3):
 * no adapter, no DB access — just the custom pages. Kept separate from
 * `src/auth.ts` so future edge consumers can import it without pulling in
 * Node-only modules.
 */
export const authConfig = {
  pages: {
    signIn: "/sign-in",
    error: "/sign-in",
  },
} satisfies Partial<NextAuthConfig>;
