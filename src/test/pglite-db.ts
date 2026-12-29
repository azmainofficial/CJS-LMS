import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";

interface DrizzleJournal {
  entries: Array<{ tag: string }>;
}

const DRIZZLE_DIR = path.resolve(process.cwd(), "drizzle");

function loadMigrationSqls(): string[] {
  const journalPath = path.join(DRIZZLE_DIR, "meta", "_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8")) as DrizzleJournal;
  return journal.entries.map((entry) =>
    readFileSync(path.join(DRIZZLE_DIR, `${entry.tag}.sql`), "utf8"),
  );
}

const CACHED_MIGRATIONS = loadMigrationSqls();

export interface TestPgliteDb {
  pglite: PGlite;
  db: PgliteDatabase<typeof schema>;
  close: () => Promise<void>;
}

/**
 * Creates a fresh in-memory PGlite Postgres database with all `drizzle/*.sql`
 * migrations applied, wired to Drizzle with the full project schema.
 */
export async function createTestPgliteDb(): Promise<TestPgliteDb> {
  const pglite = new PGlite();
  for (const migrationSql of CACHED_MIGRATIONS) {
    await pglite.exec(migrationSql);
  }
  const db = drizzle(pglite, { schema });
  return {
    pglite,
    db,
    close: async () => {
      await pglite.close();
    },
  };
}
