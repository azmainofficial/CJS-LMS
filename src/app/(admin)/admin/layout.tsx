import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin/admin-nav";
import { requireRole } from "@/lib/dal";

/**
 * Admin console shell (docs/08 §3, §6.9). Every page below /admin re-checks
 * `requireRole("admin")` itself too; this layout only adds the section nav.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireRole("admin");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-8">
      <AdminNav />
      <div className="mt-6">{children}</div>
    </div>
  );
}
