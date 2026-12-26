import { SAVE_DATA_KEY } from '../config/settings';
import { CHAPTER_ONE_OBJECTIVES, ObjectiveId } from '../quests/ChapterOneObjectives';
import { TEMPLE_SPAWN } from '../levels/SpawnPoints';

export const SAVE_VERSION = 1;

export type EquippedWeaponState = 'none' | 'divyadhanu_hand' | 'divyadhanu_back';

export interface SaveEnvironmentFlags {
  pedestalEmpty: boolean;
  mandalaDimmed: boolean;
  carvingsGlowing: boolean;
  torchesReignited: boolean;
  windStrengthened: boolean;
  sealedGateAwakened: boolean;
}

export interface SaveDataV1 {
  version: number;
  chapter: number;
  chapterTitle: string;
  objective: ObjectiveId;
  completedObjectives: ObjectiveId[];
  playerPosition: [number, number, number];
  playerYaw: number;
  acquiredWeapons: string[];
  equippedWeapon: EquippedWeaponState;
  bowAcquired: boolean;
  bowExamined: boolean;
  completedCinematics: string[];
  environmentFlags: SaveEnvironmentFlags;
  checkpointId: string;
  savedAt: string;
}

const VALID_OBJECTIVES = new Set<string>(Object.keys(CHAPTER_ONE_OBJECTIVES));
const VALID_EQUIPPED = new Set<string>(['none', 'divyadhanu_hand', 'divyadhanu_back']);

export function createDefaultEnvFlags(acquired = false): SaveEnvironmentFlags {
  return {
    pedestalEmpty: acquired,
    mandalaDimmed: acquired,
    carvingsGlowing: acquired,
    torchesReignited: acquired,
    windStrengthened: acquired,
    sealedGateAwakened: acquired,
  };
}

function isFiniteTuple3(v: unknown): v is [number, number, number] {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    v.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

/**
 * Strictly validates loaded JSON before allowing it into live game state.
 * Returns null if missing, corrupted, incompatible version, or malformed.
 */
export function validateSaveData(raw: unknown): SaveDataV1 | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<SaveDataV1>;

  if (s.version !== SAVE_VERSION) return null;
  if (typeof s.chapter !== 'number' || !Number.isFinite(s.chapter) || s.chapter < 1) return null;
  if (typeof s.objective !== 'string' || !VALID_OBJECTIVES.has(s.objective)) return null;
  if (!isFiniteTuple3(s.playerPosition)) return null;
  if (typeof s.playerYaw !== 'number' || !Number.isFinite(s.playerYaw)) return null;

  // Reject impossible coordinates far outside the temple bounds
  const [px, py, pz] = s.playerPosition;
  if (Math.abs(px) > 60 || py < -15 || py > 25 || Math.abs(pz) > 60) return null;

  const acquiredWeapons = Array.isArray(s.acquiredWeapons)
    ? s.acquiredWeapons.filter((w): w is string => typeof w === 'string')
    : [];
  const bowAcquired = Boolean(s.bowAcquired);
  const equippedRaw = typeof s.equippedWeapon === 'string' && VALID_EQUIPPED.has(s.equippedWeapon)
    ? (s.equippedWeapon as EquippedWeaponState)
    : bowAcquired
      ? 'divyadhanu_hand'
      : 'none';

  const completedObjectives = Array.isArray(s.completedObjectives)
    ? (s.completedObjectives.filter((o): o is ObjectiveId => typeof o === 'string' && VALID_OBJECTIVES.has(o)))
    : [];

  const completedCinematics = Array.isArray(s.completedCinematics)
    ? s.completedCinematics.filter((c): c is string => typeof c === 'string')
    : [];

  const ef = (s.environmentFlags ?? {}) as Partial<SaveEnvironmentFlags>;

  return {
    version: SAVE_VERSION,
    chapter: s.chapter,
    chapterTitle: typeof s.chapterTitle === 'string' ? s.chapterTitle : 'CHAPTER I — THE FORGOTTEN TEMPLE',
    objective: s.objective as ObjectiveId,
    completedObjectives,
    playerPosition: [px, py, pz],
    playerYaw: s.playerYaw,
    acquiredWeapons: bowAcquired && !acquiredWeapons.includes('divyadhanu')
      ? [...acquiredWeapons, 'divyadhanu']
      : acquiredWeapons,
    equippedWeapon: bowAcquired ? (equippedRaw === 'none' ? 'divyadhanu_hand' : equippedRaw) : 'none',
    bowAcquired,
    bowExamined: Boolean(s.bowExamined || bowAcquired),
    completedCinematics,
    environmentFlags: {
      pedestalEmpty: Boolean(ef.pedestalEmpty ?? bowAcquired),
      mandalaDimmed: Boolean(ef.mandalaDimmed ?? bowAcquired),
      carvingsGlowing: Boolean(ef.carvingsGlowing ?? bowAcquired),
      torchesReignited: Boolean(ef.torchesReignited ?? bowAcquired),
      windStrengthened: Boolean(ef.windStrengthened ?? bowAcquired),
      sealedGateAwakened: Boolean(ef.sealedGateAwakened ?? bowAcquired),
    },
    checkpointId: typeof s.checkpointId === 'string' ? s.checkpointId : 'temple_entrance',
    savedAt: typeof s.savedAt === 'string' ? s.savedAt : new Date().toISOString(),
  };
}

class SaveManager {
  public load(): SaveDataV1 | null {
    try {
      const raw = window.localStorage.getItem(SAVE_DATA_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as unknown;
      const validated = validateSaveData(parsed);
      if (!validated) {
        console.warn('[THE LAST ASTRA] Ignoring invalid or incompatible save data.');
      }
      return validated;
    } catch {
      console.warn('[THE LAST ASTRA] Failed to parse local save data.');
      return null;
    }
  }

  public hasValidSave(): boolean {
    return this.load() !== null;
  }

  public save(data: SaveDataV1): boolean {
    try {
      const validated = validateSaveData(data);
      if (!validated) {
        console.warn('[THE LAST ASTRA] Refusing to persist invalid save payload.');
        return false;
      }
      window.localStorage.setItem(SAVE_DATA_KEY, JSON.stringify(validated));
      return true;
    } catch {
      // Ignore storage quota errors inside sandboxed iframes
      return false;
    }
  }

  public clear(): void {
    try {
      window.localStorage.removeItem(SAVE_DATA_KEY);
    } catch {
      // Ignore
    }
  }

  public createFreshSave(): SaveDataV1 {
    return {
      version: SAVE_VERSION,
      chapter: 1,
      chapterTitle: 'CHAPTER I — THE FORGOTTEN TEMPLE',
      objective: 'explore_temple',
      completedObjectives: [],
      playerPosition: [...TEMPLE_SPAWN.position],
      playerYaw: TEMPLE_SPAWN.playerYaw,
      acquiredWeapons: [],
      equippedWeapon: 'none',
      bowAcquired: false,
      bowExamined: false,
      completedCinematics: [],
      environmentFlags: createDefaultEnvFlags(false),
      checkpointId: 'temple_entrance',
      savedAt: new Date().toISOString(),
    };
  }
}

export const saveManager = new SaveManager();
