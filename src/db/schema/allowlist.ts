import { pgTable, uuid, text, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { userRole, allowlistStatus } from "./enums";
import { users } from "./auth";
import { batches } from "./curriculum";

export const allowlistEntries = pgTable(
  "allowlist_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(), // stored lowercased
    role: userRole("role").notNull().default("student"),
    displayName: text("display_name"), // D2: child name on guardian email
    passwordHash: text("password_hash"), // optional beta password set by Admin
    defaultBatchId: uuid("default_batch_id").references(() => batches.id, {
      onDelete: "set null",
    }),
    status: allowlistStatus("status").notNull().default("invited"),
    invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
    acceptedBy: uuid("accepted_by").references(() => users.id, { onDelete: "set null" }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // partial unique: a revoked row must not block re-inviting the same email
    uniqueIndex("allowlist_email_active_uq")
      .on(sql`lower(${t.email})`)
      .where(sql`${t.status} <> 'revoked'`),
    index("allowlist_status_idx").on(t.status),
  ],
);

export type AllowlistEntry = typeof allowlistEntries.$inferSelect;
export type NewAllowlistEntry = typeof allowlistEntries.$inferInsert;
