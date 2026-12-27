"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  SlidersHorizontal,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { signOutAction } from "@/actions/auth";
import { setLocaleAction } from "@/actions/locale";
import { type AppLocale, locales } from "@/i18n/config";
import { formatNumber } from "@/lib/i18n";

export interface AdminSidebarCourseItem {
  id: string;
  title: string;
  batchCount: number;
}

interface AdminSidebarShellProps {
  adminName: string;
  adminEmail: string;
  invitedCount: number;
  activeUsersCount: number;
  coursesCount: number;
  batchesCount: number;
  unassignedBatchesCount: number;
  courses: AdminSidebarCourseItem[];
  children: ReactNode;
}

function getInitials(name: string, email: string): string {
  const source = (name || email).trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

/**
 * Executive SaaS Admin Console Shell with Dedicated Sidebar Navigation.
 * - Fixed 272px desktop left sidebar (`lg+`) with violet Admin accent
 * - Accessible native `<dialog>` mobile slide-over drawer (Escape, focus return, backdrop click)
 * - Sticky 64px top utility bar with quick Invite action and EN | বাংলা switcher
 */
export function AdminSidebarShell({
  adminName,
  adminEmail,
  invitedCount,
  activeUsersCount,
  coursesCount,
  batchesCount,
  unassignedBatchesCount,
  courses,
  children,
}: AdminSidebarShellProps) {
  const pathname = usePathname() ?? "/admin";
  const locale = useLocale() as AppLocale;
  const t = useTranslations("AdminNav");
  const tCommon = useTranslations("Common");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const drawerId = useId();

  const initials = getInitials(adminName, adminEmail);

  // Sync native <dialog> modal state for the mobile navigation drawer
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (drawerOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [drawerOpen]);

  // Derive top utility bar title from current admin route
  const sectionTitle = pathname.startsWith("/admin/allowlist")
    ? t("sectionAllowlist")
    : pathname.startsWith("/admin/users")
      ? t("sectionUsers")
      : pathname.startsWith("/admin/courses")
        ? t("sectionCourses")
        : pathname.startsWith("/admin/batches")
          ? t("sectionBatches")
          : pathname.startsWith("/admin/settings")
            ? t("sectionSettings")
            : t("overview");

  const isExactOverview = pathname === "/admin";
  const isAllowlist = pathname === "/admin/allowlist" || pathname.startsWith("/admin/allowlist/");
  const isUsers = pathname === "/admin/users" || pathname.startsWith("/admin/users/");
  const isCourses = pathname === "/admin/courses" || pathname.startsWith("/admin/courses/");
  const isBatches = pathname === "/admin/batches" || pathname.startsWith("/admin/batches/");
  const isSettings = pathname === "/admin/settings" || pathname.startsWith("/admin/settings/");

  const closeDrawer = () => setDrawerOpen(false);

  const renderSidebarContent = (isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col bg-white text-slate-800">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 px-4">
        <Link
          href="/admin"
          onClick={closeDrawer}
          className="flex min-w-0 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          <Image
            src="/logo.png"
            alt={tCommon("brand")}
            width={108}
            height={42}
            priority
            className="h-8 w-auto object-contain"
          />
          <span className="rounded-md bg-violet-600/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-violet-700 uppercase">
            {t("portalTag")}
          </span>
        </Link>

        {isMobileDrawer ? (
          <button
            type="button"
            onClick={closeDrawer}
            aria-label={t("closeMenu")}
            className="flex size-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>

      {/* Scrollable Navigation Sections */}
      <nav
        aria-label={isMobileDrawer ? t("mobileAriaLabel") : t("ariaLabel")}
        className="flex-1 space-y-6 overflow-y-auto px-3 py-4"
      >
        {/* Overview Group */}
        <div className="space-y-1">
          <p className="px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            {t("overviewGroup")}
          </p>

          <Link
            href="/admin"
            onClick={closeDrawer}
            aria-current={isExactOverview ? "page" : undefined}
            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
              isExactOverview
                ? "bg-violet-600/10 text-violet-700"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <LayoutDashboard aria-hidden className="size-4 shrink-0" />
              <span>{t("overview")}</span>
            </span>
          </Link>

          <Link
            href="/admin/settings"
            onClick={closeDrawer}
            aria-current={isSettings ? "page" : undefined}
            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
              isSettings
                ? "bg-violet-600/10 text-violet-700"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <SlidersHorizontal aria-hidden className="size-4 shrink-0" />
              <span>{t("settings")}</span>
            </span>
          </Link>
        </div>

        {/* People & Access Group */}
        <div className="space-y-1">
          <p className="px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            {t("peopleGroup")}
          </p>

          <Link
            href="/admin/allowlist"
            onClick={closeDrawer}
            aria-current={isAllowlist ? "page" : undefined}
            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
              isAllowlist
                ? "bg-violet-600/10 text-violet-700"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <UserPlus aria-hidden className="size-4 shrink-0" />
              <span>{t("allowlist")}</span>
            </span>
            {invitedCount > 0 ? (
              <span
                title={t("pendingInvitesBadge", { count: formatNumber(invitedCount, locale) })}
                className="inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold text-white"
              >
                {formatNumber(invitedCount, locale)}
              </span>
            ) : null}
          </Link>

          <Link
            href="/admin/users"
            onClick={closeDrawer}
            aria-current={isUsers ? "page" : undefined}
            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
              isUsers
                ? "bg-violet-600/10 text-violet-700"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Users aria-hidden className="size-4 shrink-0" />
              <span>{t("users")}</span>
            </span>
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-500">
              {formatNumber(activeUsersCount, locale)}
            </span>
          </Link>
        </div>

        {/* Curriculum & Classes Group */}
        <div className="space-y-1">
          <p className="px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            {t("curriculumGroup")}
          </p>

          <Link
            href="/admin/courses"
            onClick={closeDrawer}
            aria-current={pathname === "/admin/courses" ? "page" : undefined}
            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
              isCourses
                ? "bg-violet-600/10 text-violet-700"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <BookOpen aria-hidden className="size-4 shrink-0" />
              <span>{t("courses")}</span>
            </span>
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-500">
              {formatNumber(coursesCount, locale)}
            </span>
          </Link>

          <Link
            href="/admin/batches"
            onClick={closeDrawer}
            aria-current={isBatches ? "page" : undefined}
            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
              isBatches
                ? "bg-violet-600/10 text-violet-700"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Layers aria-hidden className="size-4 shrink-0" />
              <span>{t("batches")}</span>
            </span>
            <span className="flex items-center gap-1">
              {unassignedBatchesCount > 0 ? (
                <span
                  title={t("unassignedBatchesBadge", {
                    count: formatNumber(unassignedBatchesCount, locale),
                  })}
                  className="inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white"
                >
                  !{formatNumber(unassignedBatchesCount, locale)}
                </span>
              ) : null}
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-500">
                {formatNumber(batchesCount, locale)}
              </span>
            </span>
          </Link>

          {/* Compact Course Quick-Jumps */}
          {courses.length > 0 ? (
            <div className="pt-2">
              <p className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                {t("quickCoursesGroup")}
              </p>
              <ul className="space-y-0.5">
                {courses.map((course) => {
                  const isCourseDetail = pathname === `/admin/courses/${course.id}`;
                  return (
                    <li key={course.id}>
                      <Link
                        href={`/admin/courses/${course.id}`}
                        onClick={closeDrawer}
                        aria-current={isCourseDetail ? "page" : undefined}
                        className={`flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                          isCourseDetail
                            ? "bg-violet-50 font-semibold text-violet-700"
                            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        }`}
                      >
                        <span className="truncate">{course.title}</span>
                        <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                          {formatNumber(course.batchCount, locale)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>

        {/* Workspace Switcher */}
        <div className="border-t border-slate-200/80 pt-4">
          <p className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            {t("switchWorkspaceGroup")}
          </p>
          <Link
            href="/teacher"
            onClick={closeDrawer}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 transition outline-none hover:bg-teal-50/70 hover:text-[#007A68] focus-visible:ring-2 focus-visible:ring-[#009B85]"
          >
            <GraduationCap aria-hidden className="size-4 shrink-0 text-[#009B85]" />
            <span>{t("teacherWorkspace")}</span>
          </Link>
        </div>
      </nav>

      {/* Sidebar Footer: Admin Identity + Sign Out */}
      <div className="shrink-0 border-t border-slate-200/80 p-3">
        <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-2.5 py-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-xs font-bold text-white">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-900">{adminName}</p>
            <p className="truncate text-[11px] text-slate-500">{adminEmail}</p>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              title={t("signOut")}
              aria-label={t("signOut")}
              className="flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <LogOut aria-hidden className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-1 bg-slate-50 text-slate-900">
      {/* Skip link for keyboard navigation */}
      <a
        href="#admin-main"
        className="sr-only fixed top-3 left-3 z-50 rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white shadow-lg focus:not-sr-only"
      >
        {t("skipToContent")}
      </a>

      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden w-[272px] shrink-0 border-r border-slate-200/90 bg-white lg:sticky lg:top-0 lg:block lg:h-screen">
        {renderSidebarContent(false)}
      </aside>

      {/* Native Modal <dialog> Mobile Navigation Drawer */}
      <dialog
        ref={dialogRef}
        id={drawerId}
        aria-label={t("mobileAriaLabel")}
        onClose={() => setDrawerOpen(false)}
        onClick={(event) => {
          // Light-dismiss when clicking the dimmed backdrop outside the sheet
          if (event.target === dialogRef.current) {
            setDrawerOpen(false);
          }
        }}
        className="m-0 h-svh max-h-none w-screen max-w-none border-0 bg-transparent p-0 backdrop:bg-slate-900/45 backdrop:backdrop-blur-xs lg:hidden"
      >
        <div className="h-full w-[280px] max-w-[85vw] shadow-2xl">
          {renderSidebarContent(true)}
        </div>
      </dialog>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Sticky Executive Top Utility Bar */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t("openMenu")}
              aria-expanded={drawerOpen}
              aria-controls={drawerId}
              className="flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-violet-500 lg:hidden"
            >
              <Menu aria-hidden className="size-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <ShieldCheck
                aria-hidden
                className="hidden size-5 shrink-0 text-violet-600 sm:block"
              />
              <span className="truncate text-sm font-bold text-slate-900 sm:text-base">
                {sectionTitle}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              href="/admin/allowlist"
              className="hidden items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-violet-700 focus-visible:ring-2 focus-visible:ring-violet-500 sm:inline-flex"
            >
              <UserPlus aria-hidden className="size-3.5" />
              {t("quickInvite")}
            </Link>

            {/* Clean Bilingual EN | বাংলা Switcher */}
            <div
              role="group"
              aria-label={tCommon("languageLabel")}
              className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5"
            >
              {locales.map((item) => {
                const active = item === locale;
                return (
                  <form key={item} action={setLocaleAction.bind(null, item)}>
                    <button
                      type="submit"
                      lang={item}
                      aria-pressed={active}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                        active
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-500 hover:text-slate-900"
                      }`}
                    >
                      {tCommon(item === "en" ? "english" : "bangla")}
                    </button>
                  </form>
                );
              })}
            </div>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main
          id="admin-main"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
