import { mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const DATA_DIR = path.resolve(process.cwd(), ".local-data", "pgdata");
const HOST = process.env.LOCAL_PG_HOST ?? "127.0.0.1";
const PORT = Number(process.env.LOCAL_PG_PORT ?? "5432");

async function main() {
  mkdirSync(DATA_DIR, { recursive: true });

  const db = new PGlite(DATA_DIR);
  await db.waitReady;

  const server = new PGLiteSocketServer({
    db,
    host: HOST,
    port: PORT,
    // PGlite's socket server defaults to 1 connection, which makes local
    // scripts (seed/verify) fail with ECONNRESET while `next dev` holds its
    // idle pool connection. One server + a few CLI helpers stay well under 16.
    maxConnections: 16,
  });

  await server.start();
  console.log(`Local PostgreSQL (PGlite) listening on postgresql://postgres:postgres@${HOST}:${PORT}/postgres`);
  console.log(`Data directory: ${DATA_DIR}`);

  const shutdown = async () => {
    console.log("\nShutting down local PostgreSQL...");
    await server.stop();
    await db.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err: unknown) => {
  console.error("Failed to start local PostgreSQL:", err);
  process.exit(1);
});
