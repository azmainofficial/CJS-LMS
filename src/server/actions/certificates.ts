"use server";

import { revalidatePath } from "next/cache";
import { selfHealStudentCertificates } from "@/lib/certificates";
import { requireRole } from "@/lib/dal";
import { getDb } from "@/db";

export type IssueMyCertificatesResult =
  | { ok: true; issued: number }
  | { ok: false; error: "unknown" };

/**
 * v2.2 — Student self-heal for `/student/certificates`: checks every course
 * the signed-in student is actively enrolled in and issues any certificate
 * whose eligibility criteria are already met. Best-effort and idempotent.
 */
export async function issueMyCertificates(): Promise<IssueMyCertificatesResult> {
  const student = await requireRole("student");

  try {
    const issued = await selfHealStudentCertificates(getDb(), student.id);
    if (issued > 0) revalidatePath("/student/certificates");
    return { ok: true, issued };
  } catch (error) {
    console.error("issueMyCertificates failed:", error);
    return { ok: false, error: "unknown" };
  }
}
