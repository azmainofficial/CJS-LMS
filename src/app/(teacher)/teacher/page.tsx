import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RoleHome } from "@/components/layout/role-home";
import { requireRole } from "@/lib/dal";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("RoleHome");
  return { title: t("teacherMetaTitle") };
}

export default async function TeacherHomePage() {
  const user = await requireRole("teacher");
  return <RoleHome user={user} role="teacher" />;
}
