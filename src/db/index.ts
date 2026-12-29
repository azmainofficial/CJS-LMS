import "server-only";

import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

/** Transaction handle passed by `db.transaction(async (tx) => ...)`. */
export type DbTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/**
 * Lazy singleton so importing this module during `next build` (before env vars
 * exist) never opens a connection. Works against Neon (v1) and a self-hosted
 * Postgres on a VPS (later) by changing only `DATABASE_URL`.
 */
const globalForDb = globalThis as unknown as {
  __crjSql?: ReturnType<typeof postgres>;
  __crjDb?: Database;
};

export function getDb(): Database {
  if (!globalForDb.__crjDb) {
    const url =
      process.env.DATABASE_URL ||
      process.env.POSTGRES_URL ||
      process.env.POSTGRES_PRISMA_URL;
    if (!url) {
      throw new Error(
        "DATABASE_URL (or Vercel's POSTGRES_URL) is not set. Copy .env.example to .env.local or connect Supabase in Vercel.",
      );
    }
    const isLocalUrl =
      url.includes("127.0.0.1") || url.includes("localhost");
    const sql = postgres(url, {
      // `prepare: false` keeps compatibility with Neon's pooled (PgBouncer) endpoint.
      prepare: false,
      // Skip startup type-introspection query (faster cold starts + PGlite socket compatibility).
      fetch_types: false,
      // Enforce TLS in production unless explicitly targeting a local socket/loopback.
      ssl: process.env.NODE_ENV === "production" && !isLocalUrl ? "require" : undefined,
      // Allow parallel Promise.all queries per serverless invocation via Supavisor transaction pooler.
      // Local dev runs against PGlite's socket server (scripts/local-pg.ts), which cannot
      // pipeline concurrent queries on one connection — serialize local traffic instead.
      max: isLocalUrl ? 1 : 5,
      max_pipeline: isLocalUrl ? 1 : 100,
      idle_timeout: 20,
      connect_timeout: 10,
    });
    globalForDb.__crjSql = sql;
    globalForDb.__crjDb = drizzle(sql, { schema });
  }
  return globalForDb.__crjDb;
}
