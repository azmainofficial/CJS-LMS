import "server-only";

import type { Database } from "@/db";
import { auditLog } from "@/db/schema";

type AuditWriter = Pick<Database, "insert">;

/**
 * Appends an audit row (docs/08 §7: allowlist/role changes and admin setup
 * mutations are audited with ids + metadata only, never secrets or free text).
 * Call inside the same transaction as the mutation.
 */
export async function writeAudit(
  writer: AuditWriter,
  entry: {
    actorId: string;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  await writer.insert(auditLog).values({
    actorId: entry.actorId,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    metadata: entry.metadata ?? {},
  });
}
