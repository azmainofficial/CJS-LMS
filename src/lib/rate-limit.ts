import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Database } from "@/db";
import { rateLimits } from "@/db/schema";

/**
 * Shared fixed-window DB rate limiter (docs/10 v2.0 M16, used by v2.2).
 * One row per key in `rate_limits`; the upsert below is a single atomic
 * statement, so concurrent calls cannot lose increments. Keys are hashed
 * (`buildRateLimitKey`) so raw IPs / emails never reach the database.
 */

export interface RateLimitRule {
  limit: number;
  windowSeconds: number;
}

/** v2.2 limits (docs/11 "Phase 0 contracts"). */
export const RATE_LIMIT_RULES = {
  /** Preset sticker reactions: max 20 per student per school-timezone day. */
  stickerReactionDaily: { limit: 20, windowSeconds: 24 * 60 * 60 },
  /** Public parent report lookups: max 60 per IP per minute. */
  parentReportLookup: { limit: 60, windowSeconds: 60 },
  /** Public certificate verification lookups: max 30 per IP per minute. */
  certificateVerify: { limit: 30, windowSeconds: 60 },
  /** Email + password sign-in attempts: max 10 per IP per 15 minutes. */
  passwordSignIn: { limit: 10, windowSeconds: 15 * 60 },
} as const satisfies Record<string, RateLimitRule>;

export type RateLimitRuleName = keyof typeof RATE_LIMIT_RULES;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Stable, non-reversible key for a limiter subject (e.g. studentId, or the
 * client IP for anonymous pages). Returns `<scope>:<sha256 hex>`.
 */
export function buildRateLimitKey(scope: string, subject: string): string {
  const digest = createHash("sha256").update(`${scope}\u0000${subject}`).digest("hex");
  return `${scope}:${digest}`;
}

/** Pure decision helper (unit-tested; `allowed` is false once count exceeds the limit). */
export function evaluateRateLimit(
  count: number,
  expiresAt: Date,
  rule: RateLimitRule,
  now: Date = new Date(),
): RateLimitResult {
  const remaining = Math.max(0, rule.limit - count);
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((expiresAt.getTime() - now.getTime()) / 1000),
  );
  return { allowed: count <= rule.limit, remaining, retryAfterSeconds };
}

/**
 * Atomically counts one hit against `key` and reports whether it is allowed.
 * Resets the window when the previous window has already expired.
 */
export async function consumeRateLimit(
  db: Pick<Database, "insert">,
  key: string,
  rule: RateLimitRule,
  now: Date = new Date(),
): Promise<RateLimitResult> {
  const expiresAt = new Date(now.getTime() + rule.windowSeconds * 1000);
  const nowIso = now.toISOString();
  const expiresAtIso = expiresAt.toISOString();
  const reset = sql`${rateLimits.expiresAt} <= ${nowIso}::timestamptz`;

  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, windowStart: now, expiresAt })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${reset} then 1 else ${rateLimits.count} + 1 end`,
        windowStart: sql`case when ${reset} then ${nowIso}::timestamptz else ${rateLimits.windowStart} end`,
        expiresAt: sql`case when ${reset} then ${expiresAtIso}::timestamptz else ${rateLimits.expiresAt} end`,
      },
    })
    .returning({ count: rateLimits.count, expiresAt: rateLimits.expiresAt });

  if (!row) throw new Error("consumeRateLimit: upsert returned no row");
  return evaluateRateLimit(row.count, row.expiresAt, rule, now);
}
