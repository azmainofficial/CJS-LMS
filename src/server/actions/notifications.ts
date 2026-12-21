"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { requireUser } from "@/lib/dal";
import { isUuid } from "@/lib/uuid";

export async function markNotificationRead(notificationId: string): Promise<void> {
  const user = await requireUser();
  if (!isUuid(notificationId)) return;

  await getDb()
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.id, notificationId), eq(notifications.userId, user.id)));

  revalidatePath("/student/notifications");
  revalidatePath("/student");
}

export async function markAllNotificationsRead(): Promise<void> {
  const user = await requireUser();

  await getDb()
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));

  revalidatePath("/student/notifications");
  revalidatePath("/student");
}
