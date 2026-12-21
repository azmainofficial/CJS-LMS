"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CalendarCheck2,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { signOutAction } from "@/actions/auth";
import { setLocaleAction } from "@/actions/locale";
import { type AppLocale, locales } from "@/i18n/config";
import { formatNumber } from "@/lib/i18n";

export interface SidebarBatchItem {
  id: string;
  name: string;
  courseTitle: string;
  studentCount: number;
}

export interface SidebarCourseItem {
  id: string;
  title: string;
  publishedMissions: number;
  totalMissions: number;
}

interface TeacherSidebarShellProps {
  teacherName: string;
  teacherEmail: string;
  isAdmin: boolean;
  pendingReviewCount: number;
  batches: SidebarBatchItem[];
  courses: SidebarCourseItem[];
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
 * Professional Edu-Tech Teacher Workspace Shell with Dedicated Sidebar Navigation.
 * - Fixed 272px left sidebar on desktop (`lg+`), smooth slide-over drawer on mobile
 * - Clean neutral slate-50 workspace canvas, crisp white cards, Teal #009B85 active accents
 * - Live sidebar access to Overview, Review Queue, My Batches (+ Attendance), and Courses (+ New Mission)
 */
export function TeacherSidebarShell({
  teacherName,
  teacherEmail,
  isAdmin,
  pendingReviewCount,
  batches,
  courses,
  children,
}: TeacherSidebarShellProps) {
  const pathname = usePathname() ?? "/teacher";
  const locale = useLocale() as AppLocale;
  const t = useTranslations("TeacherNav");
  const tCommon = useTranslations("Common");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const initials = getInitials(teacherName, teacherEmail);

  // Derive concise topbar title from current route
  const sectionTitle = pathname.includes("/attendance")
    ? t("sectionAttendance")
    : pathname.startsWith("/teacher/batches/")
      ? t("sectionBatch")
      : pathname.startsWith("/teacher/submissions/")
        ? t("sectionReview")
        : pathname.includes("/missions")
          ? t("sectionMissions")
          : t("dashboard");

  const firstCourseId = courses[0]?.id ?? null;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white text-slate-800">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 px-4">
        <Link
          href="/teacher"
          onClick={() => setDrawerOpen(false)}
          className="flex min-w-0 items-center gap-2.5"
        >
          <Image
            src="/logo.png"
            alt={tCommon("brand")}
            width={108}
            height={42}
            priority
            className="h-8 w-auto object-contain"
          />
          <span className="rounded-md bg-[#009B85]/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#007A68] uppercase">
            {t("portalTag")}
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label={t("closeMenu")}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 lg:hidden"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>

      {/* Scrollable Navigation Sections */}
      <nav
        aria-label={t("ariaLabel")}
        className="flex-1 space-y-6 overflow-y-auto px-3 py-4"
      >
        {/* Primary Workspace Links */}
        <div className="space-y-1">
          <p className="px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            {t("workspaceGroup")}
          </p>

          <Link
            href="/teacher"
            onClick={() => setDrawerOpen(false)}
            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
              pathname === "/teacher"
                ? "bg-[#009B85]/10 text-[#007A68]"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <LayoutDashboard aria-hidden className="size-4 shrink-0" />
              <span>{t("dashboard")}</span>
            </span>
          </Link>

          <Link
            href="/teacher#pending-reviews"
            onClick={() => setDrawerOpen(false)}
            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
              pathname.startsWith("/teacher/submissions/")
                ? "bg-[#009B85]/10 text-[#007A68]"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <ClipboardCheck aria-hidden className="size-4 shrink-0" />
              <span>{t("reviewQueue")}</span>
            </span>
            {pendingReviewCount > 0 ? (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold text-white">
                {formatNumber(pendingReviewCount, locale)}
              </span>
            ) : null}
          </Link>
        </div>

        {/* My Batches Group */}
        <div className="space-y-1">
          <div className="flex items-center justify-between px-2.5">
            <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              {t("batchesGroup")}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">
              {formatNumber(batches.length, locale)}
            </span>
          </div>

          {batches.length === 0 ? (
            <p className="px-3 py-1.5 text-xs text-slate-400">{t("noBatches")}</p>
          ) : (
            <ul className="space-y-1">
              {batches.map((batch) => {
                const isBatchActive = pathname.startsWith(`/teacher/batches/${batch.id}`);
                const isAttendanceActive = pathname === `/teacher/batches/${batch.id}/attendance`;

                return (
                  <li key={batch.id} className="flex items-center gap-1">
                    <Link
                      href={`/teacher/batches/${batch.id}`}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        isBatchActive && !isAttendanceActive
                          ? "bg-[#009B85]/10 text-[#007A68]"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Users aria-hidden className="size-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{batch.name}</span>
                      </span>
                      <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                        {formatNumber(batch.studentCount, locale)}
                      </span>
                    </Link>
                    <Link
                      href={`/teacher/batches/${batch.id}/attendance`}
                      onClick={() => setDrawerOpen(false)}
                      title={t("attendanceTooltip")}
                      aria-label={`${batch.name} — ${t("attendanceTooltip")}`}
                      className={`flex size-8 shrink-0 items-center justify-center rounded-lg transition ${
                        isAttendanceActive
                          ? "bg-[#009B85] text-white"
                          : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      }`}
                    >
                      <CalendarCheck2 aria-hidden className="size-3.5" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Courses & Missions Group */}
        <div className="space-y-1">
          <div className="flex items-center justify-between px-2.5">
            <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              {t("coursesGroup")}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">
              {formatNumber(courses.length, locale)}
            </span>
          </div>

          {courses.length === 0 ? (
            <p className="px-3 py-1.5 text-xs text-slate-400">{t("noCourses")}</p>
          ) : (
            <ul className="space-y-1">
              {courses.map((course) => {
                const isCourseActive = pathname.startsWith(`/teacher/courses/${course.id}`);

                return (
                  <li key={course.id} className="flex items-center gap-1">
                    <Link
                      href={`/teacher/courses/${course.id}/missions`}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        isCourseActive
                          ? "bg-[#009B85]/10 text-[#007A68]"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <BookOpen aria-hidden className="size-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{course.title}</span>
                      </span>
                      <span className="shrink-0 text-[10px] font-bold text-slate-400">
                        {formatNumber(course.publishedMissions, locale)}/
                        {formatNumber(course.totalMissions, locale)}
                      </span>
                    </Link>
                    <Link
                      href={`/teacher/courses/${course.id}/missions/new`}
                      onClick={() => setDrawerOpen(false)}
                      title={t("quickNewMission")}
                      aria-label={`${course.title} — ${t("quickNewMission")}`}
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-[#009B85]"
                    >
                      <Plus aria-hidden className="size-3.5" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Admin Console Link (shown only to admins) */}
        {isAdmin ? (
          <div className="border-t border-slate-200/80 pt-4">
            <Link
              href="/admin"
              onClick={() => setDrawerOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <ShieldCheck aria-hidden className="size-4 text-violet-600" />
              <span>{t("adminConsole")}</span>
            </Link>
          </div>
        ) : null}
      </nav>

      {/* Sidebar Footer: Teacher Identity + Sign Out */}
      <div className="shrink-0 border-t border-slate-200/80 p-3">
        <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-2.5 py-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#009B85] text-xs font-bold text-white">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-900">{teacherName}</p>
            <p className="truncate text-[11px] text-slate-500">{teacherEmail}</p>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              title={t("signOut")}
              aria-label={t("signOut")}
              className="flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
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
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden w-[272px] shrink-0 border-r border-slate-200/90 bg-white lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            aria-hidden
          />
          <aside className="relative z-10 h-full w-[280px] max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Sticky Workspace Top Utility Bar */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t("openMenu")}
              className="flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu aria-hidden className="size-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <GraduationCap aria-hidden className="hidden size-5 shrink-0 text-[#009B85] sm:block" />
              <span className="truncate text-sm font-bold text-slate-900 sm:text-base">
                {sectionTitle}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {firstCourseId ? (
              <Link
                href={`/teacher/courses/${firstCourseId}/missions/new`}
                className="hidden items-center gap-1.5 rounded-lg bg-[#009B85] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#008270] sm:inline-flex"
              >
                <Plus aria-hidden className="size-3.5" />
                {t("quickNewMission")}
              </Link>
            ) : null}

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
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
