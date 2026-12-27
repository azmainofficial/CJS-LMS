import type { Metadata } from "next";
import { SlidersHorizontal } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EconomySettingsForm } from "@/components/admin/economy-settings-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { requireRole } from "@/lib/dal";
import { getEconomySettings } from "@/lib/economy-store";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminSettings");
  return { title: t("metaTitle") };
}

export default async function AdminSettingsPage() {
  await requireRole("admin");
  const t = await getTranslations("AdminSettings");
  const settings = await getEconomySettings();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={<SlidersHorizontal className="size-5" />}
        title={t("title")}
        subtitle={t("subtitle")}
      />
      <EconomySettingsForm initial={settings} />
    </div>
  );
}
