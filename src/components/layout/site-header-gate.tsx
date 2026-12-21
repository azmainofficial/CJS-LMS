"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * Hides the generic `SiteHeader` on `/student/*` (full-screen Roblox Game Top Bar),
 * `/teacher/*` (Teacher Sidebar Workspace), and `/admin/*` (Admin Console Sidebar).
 */
export function SiteHeaderGate({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  if (
    pathname.startsWith("/student") ||
    pathname.startsWith("/teacher") ||
    pathname.startsWith("/admin")
  ) {
    return null;
  }
  return <>{children}</>;
}
