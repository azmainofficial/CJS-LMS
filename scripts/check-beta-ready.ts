import { config } from "dotenv";
import postgres from "postgres";

config({ path: [".env.local", ".env"], quiet: true });

function status(ok: boolean, label: string, detail?: string) {
  const icon = ok ? "✓" : "✗";
  console.log(`${icon} ${label}${detail ? ` — ${detail}` : ""}`);
}

async function main() {
  console.log("=== Creative Juniors LMS — Beta Readiness Check ===\n");

  const dbUrl = process.env.DATABASE_URL?.trim() ?? "";
  const directUrl = process.env.DIRECT_DATABASE_URL?.trim() ?? "";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "") ?? "";
  const supabaseSecret = (
    process.env.SUPABASE_SECRET_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    ""
  ).trim();
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET ?? "student-submissions").trim();

  const isSupabaseDb = dbUrl.includes("supabase.co") || dbUrl.includes("supabase.com");
  status(Boolean(dbUrl), "DATABASE_URL configured", isSupabaseDb ? "Supabase Postgres" : "Local/Other Postgres");
  status(Boolean(directUrl), "DIRECT_DATABASE_URL configured");
  status(Boolean(process.env.AUTH_SECRET?.trim()), "AUTH_SECRET configured");
  status(
    Boolean(process.env.AUTH_GOOGLE_ID?.trim() && process.env.AUTH_GOOGLE_SECRET?.trim()),
    "Google OAuth credentials (AUTH_GOOGLE_ID & AUTH_GOOGLE_SECRET)",
    process.env.AUTH_GOOGLE_ID?.trim() ? "set" : "missing — required for live Google Sign-In on Vercel",
  );
  status(
    Boolean(process.env.BOOTSTRAP_ADMIN_EMAIL?.trim()),
    "BOOTSTRAP_ADMIN_EMAIL configured",
    process.env.BOOTSTRAP_ADMIN_EMAIL?.trim() || "missing",
  );
  status(
    Boolean(process.env.CRON_SECRET?.trim()),
    "CRON_SECRET configured",
    process.env.CRON_SECRET?.trim() ? "set" : "recommended for /api/cron/storage-cleanup on Vercel",
  );

  if (dbUrl) {
    const sql = postgres(dbUrl, { prepare: false, fetch_types: false, max: 1, connect_timeout: 10 });
    try {
      const [{ count: tableCount }] = await sql<{ count: string }[]>`
        select count(*)::text as count
        from information_schema.tables
        where table_schema = 'public'
      `;
      const [{ count: migCount }] = await sql<{ count: string }[]>`
        select count(*)::text as count
        from drizzle.__drizzle_migrations
      `;
      const [{ count: badgeCount }] = await sql<{ count: string }[]>`
        select count(*)::text as count from badges
      `;
      const [{ count: allowCount }] = await sql<{ count: string }[]>`
        select count(*)::text as count from allowlist_entries where status <> 'revoked'
      `;
      const [{ count: courseCount }] = await sql<{ count: string }[]>`
        select count(*)::text as count from courses
      `;

      status(true, "Live Postgres connection succeeded", `${tableCount} public tables, ${migCount} applied migrations`);
      status(Number(badgeCount) >= 8, "Badges seeded", `${badgeCount} badges`);
      status(Number(allowCount) > 0, "Allowlist seeded", `${allowCount} active entries, ${courseCount} courses`);
    } catch (err) {
      status(false, "Live Postgres connection failed", err instanceof Error ? err.message : String(err));
    } finally {
      await sql.end();
    }
  }

  if (supabaseUrl && supabaseSecret) {
    try {
      const res = await fetch(`${supabaseUrl}/storage/v1/bucket/${encodeURIComponent(bucket)}`, {
        headers: {
          apikey: supabaseSecret,
          Authorization: `Bearer ${supabaseSecret}`,
        },
      });
      if (res.ok) {
        const info = (await res.json()) as { public?: boolean; name?: string };
        status(
          info.public === false,
          `Supabase Storage bucket '${info.name ?? bucket}'`,
          info.public === false ? "exists & PRIVATE (child-safe)" : "WARNING: bucket is PUBLIC — switch to private!",
        );
      } else {
        status(false, `Supabase Storage bucket '${bucket}'`, `HTTP ${res.status} — create a private bucket named '${bucket}'`);
      }
    } catch (err) {
      status(false, "Supabase Storage check failed", err instanceof Error ? err.message : String(err));
    }
  } else {
    status(false, "Supabase Storage server credentials", "set NEXT_PUBLIC_SUPABASE_URL & SUPABASE_SECRET_KEY");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
