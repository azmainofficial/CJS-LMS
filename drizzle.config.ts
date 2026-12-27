import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Load .env.local first, then fall back to .env (existing vars are not overridden).
config({ path: [".env.local", ".env"], quiet: true });

export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Supabase: migrations need the direct/session connection (port 5432).
    // The app runtime keeps using the pooled DATABASE_URL (port 6543).
    url:
      process.env.DIRECT_DATABASE_URL ||
      process.env.POSTGRES_URL_NON_POOLING ||
      process.env.DATABASE_URL ||
      process.env.POSTGRES_URL ||
      "",
  },
  strict: true,
  verbose: true,
});
