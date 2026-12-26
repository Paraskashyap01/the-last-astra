import {
  CHAPTER_ONE_OBJECTIVES,
  CHAPTER_ONE_ORDER,
  getObjectiveOrder,
  ObjectiveDef,
  ObjectiveId,
} from './ChapterOneObjectives';

/**
 * Reusable quest progression manager preventing duplicate triggers or backwards regression.
 * Works cleanly alongside Zustand store and versioned SaveManager.
 */
export class QuestManager {
  public static canAdvance(current: ObjectiveId, next: ObjectiveId, completed: ObjectiveId[]): boolean {
    if (current === next) return false;
    if (completed.includes(next)) return false;
    return getObjectiveOrder(next) > getObjectiveOrder(current);
  }

  public static completeAndAdvance(
    current: ObjectiveId,
    target: ObjectiveId,
    completed: ObjectiveId[],
  ): { objective: ObjectiveId; completed: ObjectiveId[]; newlyCompleted: ObjectiveId | null } {
    if (!QuestManager.canAdvance(current, target, completed)) {
      return { objective: current, completed, newlyCompleted: null };
    }

    // Mark every objective strictly prior to `target` as completed exactly once
    const nextCompleted = new Set<ObjectiveId>(completed);
    const targetOrder = getObjectiveOrder(target);
    let newlyCompleted: ObjectiveId | null = null;
    for (const id of CHAPTER_ONE_ORDER) {
      if (getObjectiveOrder(id) < targetOrder && !nextCompleted.has(id)) {
        nextCompleted.add(id);
        newlyCompleted = id;
      }
    }

    return {
      objective: target,
      completed: Array.from(nextCompleted),
      newlyCompleted,
    };
  }

  public static getDefinition(id: ObjectiveId): ObjectiveDef {
    return CHAPTER_ONE_OBJECTIVES[id] ?? CHAPTER_ONE_OBJECTIVES.explore_temple;
  }
}
