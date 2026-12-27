import { config } from "dotenv";
import { and, eq, ne, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { AVATAR_CATALOG } from "../src/db/seed-data/avatar-catalog";
import { BADGE_SEED } from "../src/db/seed-data/badges";
import * as schema from "../src/db/schema";
import { allowlistEntries, badges, users } from "../src/db/schema";
import { hashPassword } from "../src/lib/auth/password";
import { normalizeEmail } from "../src/lib/email";

config({ path: [".env.local", ".env"], quiet: true });

/**
 * Idempotent bootstrap seed (docs/08-v1-architecture-blueprint.md §2.2.10, §5.9):
 * 1. Seeds/updates the preset badge catalog (keyed by stable `code`).
 * 2. Adds (or re-roles) BOOTSTRAP_ADMIN_EMAIL as an allowlisted admin. This is
 *    the only way the first account can exist.
 *
 * Uses a direct postgres.js connection (never imports `@/db`, which is `server-only`).
 */
async function main() {
  const adminEmailRaw = process.env.BOOTSTRAP_ADMIN_EMAIL;
  if (!adminEmailRaw?.trim()) {
    throw new Error("BOOTSTRAP_ADMIN_EMAIL is not set. Add it to .env.local and run again.");
  }
  const adminEmail = normalizeEmail(adminEmailRaw);

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set. Add it to .env.local and run again.");
  }

  const sqlClient = postgres(databaseUrl, { max: 1, prepare: false, fetch_types: false });
  try {
    const db = drizzle(sqlClient, { schema });

    for (const badge of BADGE_SEED) {
      await db
        .insert(badges)
        .values(badge)
        .onConflictDoUpdate({
          target: badges.code,
          set: {
            category: badge.category,
            titleEn: badge.titleEn,
            titleBn: badge.titleBn,
            descriptionEn: badge.descriptionEn,
            descriptionBn: badge.descriptionBn,
            iconKey: badge.iconKey,
            sortOrder: badge.sortOrder,
            isActive: true,
          },
        });
    }

    const [existing] = await db
      .select()
      .from(allowlistEntries)
      .where(
        and(
          sql`lower(${allowlistEntries.email}) = ${adminEmail}`,
          ne(allowlistEntries.status, "revoked"),
        ),
      )
      .limit(1);

    const adminPasswordRaw = process.env.BOOTSTRAP_ADMIN_PASSWORD?.trim();
    const adminPasswordHash =
      adminPasswordRaw && adminPasswordRaw.length >= 6
        ? hashPassword(adminPasswordRaw)
        : undefined;

    if (existing) {
      await db
        .update(allowlistEntries)
        .set({
          role: "admin",
          email: adminEmail,
          ...(adminPasswordHash ? { passwordHash: adminPasswordHash } : {}),
        })
        .where(eq(allowlistEntries.id, existing.id));
      console.log(`Bootstrap admin already present (${existing.status}): ${adminEmail}`);
    } else {
      await db.insert(allowlistEntries).values({
        email: adminEmail,
        role: "admin",
        status: "invited",
        passwordHash: adminPasswordHash ?? null,
      });
      console.log(`Allowlisted admin: ${adminEmail}`);
    }

    // If the admin already has a user row (e.g. re-seeding after revocation), keep it active/admin.
    await db
      .update(users)
      .set({
        role: "admin",
        isActive: true,
        ...(adminPasswordHash ? { passwordHash: adminPasswordHash } : {}),
        updatedAt: new Date(),
      })
      .where(sql`lower(${users.email}) = ${adminEmail}`);

    // In local dev mode, also seed demo teacher + student allowlist rows so all 3 roles work immediately.
    if (process.env.NODE_ENV !== "production" && process.env.LOCAL_DEV_AUTH === "true") {
      const localDemoRows = [
        { email: "teacher@local.test", role: "teacher" as const, displayName: "Local Teacher" },
        { email: "student@local.test", role: "student" as const, displayName: "Local Student" },
      ];
      for (const demo of localDemoRows) {
        const [found] = await db
          .select({ id: allowlistEntries.id })
          .from(allowlistEntries)
          .where(
            and(
              sql`lower(${allowlistEntries.email}) = ${demo.email}`,
              ne(allowlistEntries.status, "revoked"),
            ),
          )
          .limit(1);
        if (!found) {
          await db.insert(allowlistEntries).values({
            email: demo.email,
            role: demo.role,
            displayName: demo.displayName,
            status: "invited",
          });
          console.log(`Allowlisted local demo ${demo.role}: ${demo.email}`);
        }
      }
    }

    console.log(
      `Badges seeded: ${BADGE_SEED.length} · Avatar catalog: ${AVATAR_CATALOG.skins.length} skins, ${AVATAR_CATALOG.hairs.length} hairs, ${AVATAR_CATALOG.outfits.length} outfits, ${AVATAR_CATALOG.accessories.length} accessories`,
    );
  } finally {
    await sqlClient.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
