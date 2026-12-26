/**
 * Reusable quest & objective definitions for CHAPTER I — THE FORGOTTEN TEMPLE.
 */

export type ObjectiveId =
  | 'explore_temple'
  | 'approach_altar'
  | 'examine_bow'
  | 'claim_bow'
  | 'discover_disturbance';

export interface ObjectiveDef {
  id: ObjectiveId;
  order: number;
  chapter: string;
  title: string;
  detail: string;
}

export const CHAPTER_ONE_TITLE = 'CHAPTER I — THE FORGOTTEN TEMPLE';

export const CHAPTER_ONE_OBJECTIVES: Record<ObjectiveId, ObjectiveDef> = {
  explore_temple: {
    id: 'explore_temple',
    order: 1,
    chapter: CHAPTER_ONE_TITLE,
    title: 'Explore the forgotten temple.',
    detail: 'Follow the sacred causeway into the courtyard.',
  },
  approach_altar: {
    id: 'approach_altar',
    order: 2,
    chapter: CHAPTER_ONE_TITLE,
    title: 'Approach the sacred altar.',
    detail: 'Draw near the glowing dais at the heart of the sanctum.',
  },
  examine_bow: {
    id: 'examine_bow',
    order: 3,
    chapter: CHAPTER_ONE_TITLE,
    title: 'Examine the divine bow.',
    detail: 'Inspect Divyadhanu at the altar.',
  },
  claim_bow: {
    id: 'claim_bow',
    order: 4,
    chapter: CHAPTER_ONE_TITLE,
    title: 'Claim Divyadhanu.',
    detail: 'Hold [E] before the altar to receive the celestial bow.',
  },
  discover_disturbance: {
    id: 'discover_disturbance',
    order: 5,
    chapter: CHAPTER_ONE_TITLE,
    title: 'Investigate the sealed gate.',
    detail: 'Discover the source of the disturbance beyond the temple.',
  },
};

export const CHAPTER_ONE_ORDER: readonly ObjectiveId[] = [
  'explore_temple',
  'approach_altar',
  'examine_bow',
  'claim_bow',
  'discover_disturbance',
] as const;

export function getObjectiveOrder(id: ObjectiveId): number {
  return CHAPTER_ONE_OBJECTIVES[id]?.order ?? 1;
}
