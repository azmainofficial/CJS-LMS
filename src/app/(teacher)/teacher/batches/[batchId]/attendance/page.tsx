import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, isNull } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { AttendanceGrid } from "@/components/teacher/attendance-grid";
import { getDb } from "@/db";
import { attendance, batches, enrollments, users } from "@/db/schema";
import { requireTeacherBatch } from "@/lib/dal";
import { isIsoDateString, todayInSchoolTimezone } from "@/lib/dates";

type PageProps = {
  params: Promise<{ batchId: string }>;
  searchParams: Promise<{ date?: string | string[] }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("TeacherAttendance");
  return { title: t("metaTitle") };
}

export default async function TeacherAttendancePage({ params, searchParams }: PageProps) {
  const { batchId } = await params;
  await requireTeacherBatch(batchId);

  const sp = await searchParams;
  const rawDate = Array.isArray(sp.date) ? sp.date[0] : sp.date;
  const classDate = rawDate && isIsoDateString(rawDate) ? rawDate : todayInSchoolTimezone();

  const t = await getTranslations("TeacherAttendance");
  const db = getDb();

  const [batch] = await db
    .select()
    .from(batches)
    .where(eq(batches.id, batchId))
    .limit(1);
  if (!batch) notFound();

  const students = await db
    .select({
      id: users.id,
      displayName: users.displayName,
      email: users.email,
      avatar: users.avatar,
    })
    .from(enrollments)
    .innerJoin(users, eq(enrollments.studentId, users.id))
    .where(and(eq(enrollments.batchId, batch.id), isNull(enrollments.removedAt)))
    .orderBy(asc(users.displayName), asc(users.email));

  const existingRows = await db
    .select({ studentId: attendance.studentId, status: attendance.status })
    .from(attendance)
    .where(and(eq(attendance.batchId, batch.id), eq(attendance.classDate, classDate)));

  const statusMap = new Map(existingRows.map((r) => [r.studentId, r.status]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href={`/teacher/batches/${batch.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft aria-hidden className="size-3.5" />
            {t("backToBatch")}
          </Link>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight">
            {t("heading", { batch: batch.name })}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">{t("catchUpNote")}</p>
        </div>

        <form method="get" className="flex items-center gap-2">
          <input
            type="date"
            name="date"
            defaultValue={classDate}
            className="h-9 rounded-xl border bg-background px-3 text-xs font-semibold"
          />
          <button
            type="submit"
            className="h-9 rounded-xl border bg-card px-3 text-xs font-bold hover:bg-muted"
          >
            {t("changeDate")}
          </button>
        </form>
      </div>

      {students.length === 0 ? (
        <div className="rounded-3xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
          {t("emptyRoster")}
        </div>
      ) : (
        <AttendanceGrid
          key={classDate}
          batchId={batch.id}
          classDate={classDate}
          initialRows={students.map((s) => ({
            studentId: s.id,
            name: s.displayName || s.email,
            avatar: s.avatar,
            status: statusMap.get(s.id) ?? "present",
          }))}
        />
      )}
    </div>
  );
}
