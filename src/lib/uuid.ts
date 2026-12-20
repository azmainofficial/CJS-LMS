import { z } from "zod";

const uuidSchema = z.uuid();

/** True when `value` is a canonical UUID string (safe to pass to uuid columns). */
export function isUuid(value: string): boolean {
  return uuidSchema.safeParse(value).success;
}
