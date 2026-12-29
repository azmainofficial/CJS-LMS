/**
 * Resolves the Auth.js signing secret.
 *
 * Security hardening (P3): never fall back to `SUPABASE_JWT_SECRET` — the
 * Auth.js session/JWT secret and the Supabase JWT signing key are separate
 * trust domains and must not be reused. Production fails closed with a clear
 * error when `AUTH_SECRET` is missing; development/test may omit it while
 * Auth.js generates an ephemeral dev secret.
 */
export function resolveAuthSecret(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  const secret = env.AUTH_SECRET?.trim();
  if (secret) return secret;

  if (env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET is required in production. Set the AUTH_SECRET environment variable (see .env.example); refusing to reuse SUPABASE_JWT_SECRET.",
    );
  }

  return undefined;
}
