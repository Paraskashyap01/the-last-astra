import { ACQUISITION_STEP_POS, ACQUISITION_FACE_YAW } from '../config/AcquisitionTimeline';
import { ObjectiveId } from '../quests/ChapterOneObjectives';
import {
  createDefaultEnvFlags,
  EquippedWeaponState,
  SAVE_VERSION,
  SaveDataV1,
  saveManager,
} from './SaveManager';

/**
 * High-level checkpoint orchestration built on SaveManager.
 * Automatically checkpoints immediately upon DIVYADHANU acquisition (normal completion or skip).
 */
class CheckpointManager {
  public saveAcquisitionCheckpoint(params: {
    position?: [number, number, number];
    yaw?: number;
    completedObjectives: ObjectiveId[];
    equippedWeapon?: EquippedWeaponState;
  }): SaveDataV1 {
    const pos: [number, number, number] = params.position
      ? [params.position[0], params.position[1], params.position[2]]
      : [ACQUISITION_STEP_POS[0], ACQUISITION_STEP_POS[1], ACQUISITION_STEP_POS[2]];

    const payload: SaveDataV1 = {
      version: SAVE_VERSION,
      chapter: 1,
      chapterTitle: 'CHAPTER I — THE FORGOTTEN TEMPLE',
      objective: 'discover_disturbance',
      completedObjectives: Array.from(
        new Set<ObjectiveId>([
          ...params.completedObjectives,
          'explore_temple',
          'approach_altar',
          'examine_bow',
          'claim_bow',
        ]),
      ),
      playerPosition: pos,
      playerYaw: Number.isFinite(params.yaw) ? (params.yaw as number) : ACQUISITION_FACE_YAW,
      acquiredWeapons: ['divyadhanu'],
      equippedWeapon: params.equippedWeapon ?? 'divyadhanu_hand',
      bowAcquired: true,
      bowExamined: true,
      completedCinematics: ['weapon_acquisition'],
      environmentFlags: createDefaultEnvFlags(true),
      checkpointId: 'divyadhanu_acquired',
      savedAt: new Date().toISOString(),
    };

    saveManager.save(payload);
    return payload;
  }

  public getLatestCheckpoint(): SaveDataV1 | null {
    return saveManager.load();
  }
}

export const checkpointManager = new CheckpointManager();
