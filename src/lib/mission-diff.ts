/**
 * Pure diff/upsert planner for ordered mission child rows (`pause_points`,
 * `quiz_questions`). Preserves existing UUIDs for updated items so editing a
 * published mission never wipes `pause_point_answers` or breaks active
 * `quiz_attempts`.
 */

export interface PlannedUpdate<T> {
  id: string;
  position: number;
  item: T;
}

export interface PlannedInsert<T> {
  position: number;
  item: T;
}

export interface ItemSyncPlan<T> {
  toUpdate: PlannedUpdate<T>[];
  toInsert: PlannedInsert<T>[];
  toDeleteIds: string[];
}

export function planItemSync<T extends { id?: string }>(
  existingIds: readonly string[],
  incoming: readonly T[],
): ItemSyncPlan<T> {
  const existingSet = new Set(existingIds);
  const claimedIds = new Set<string>();
  const toUpdate: PlannedUpdate<T>[] = [];
  const toInsert: PlannedInsert<T>[] = [];

  incoming.forEach((item, position) => {
    const candidateId = item.id;
    if (candidateId && existingSet.has(candidateId) && !claimedIds.has(candidateId)) {
      claimedIds.add(candidateId);
      toUpdate.push({ id: candidateId, position, item });
    } else {
      toInsert.push({ position, item });
    }
  });

  const toDeleteIds = existingIds.filter((id) => !claimedIds.has(id));
  return { toUpdate, toInsert, toDeleteIds };
}
