import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { isR2Configured } from "@/lib/local-media";
import { isSupabaseStorageConfigured } from "@/lib/supabase-storage";

export const dynamic = "force-dynamic";

/**
 * GET /api/health
 * Lightweight readiness & uptime check for Vercel deployments.
 * Verifies live Postgres connectivity without exposing any secrets or PII.
 */
export async function GET() {
  const storage = isSupabaseStorageConfigured()
    ? "supabase"
    : isR2Configured()
      ? "r2"
      : "local";

  try {
    await getDb().execute(sql`select 1`);
    return NextResponse.json(
      {
        ok: true,
        db: "connected",
        storage,
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err ? String((err as { code?: unknown }).code) : undefined;
    const hint = !process.env.DATABASE_URL
      ? "DATABASE_URL is not set"
      : code
        ? `DB error (${code})`
        : "DB connection failed";
    return NextResponse.json(
      {
        ok: false,
        db: "unreachable",
        hint,
        storage,
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
