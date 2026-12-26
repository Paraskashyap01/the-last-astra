import { create } from 'zustand';
import { MarkingsIntensityState } from '../config/WeaponSocketOffsets';
import { CHAPTER_ONE_OBJECTIVES, ObjectiveId } from '../quests/ChapterOneObjectives';
import { QuestManager } from '../quests/QuestManager';
import {
  createDefaultEnvFlags,
  EquippedWeaponState,
  SaveDataV1,
  SaveEnvironmentFlags,
} from '../systems/SaveManager';
import { checkpointManager } from '../systems/CheckpointManager';

export type GameState =
  | 'LOADING'
  | 'MAIN_MENU'
  | 'NEW_GAME_CINEMATIC'
  | 'WEAPON_ACQUISITION_CINEMATIC'
  | 'CHAPTER_INTRO'
  | 'GAMEPLAY'
  | 'PAUSED'
  | 'SETTINGS'
  | 'INTERACTION'
  | 'CHAPTERS'
  | 'CREDITS'
  | 'EXIT_CONFIRM'
  | 'EXITED';

export type InteractionTargetId = 'divyadhanu' | 'sealed_gate' | null;

export type { ObjectiveId };

export interface TutorialProgress {
  moved: boolean;
  looked: boolean;
  sprinted: boolean;
  jumped: boolean;
  dodged: boolean;
  crouched: boolean;
  interacted: boolean;
}

const TUTORIAL_STORAGE_KEY = 'the_last_astra_tutorials_v1';

const DEFAULT_TUTORIAL: TutorialProgress = {
  moved: false,
  looked: false,
  sprinted: false,
  jumped: false,
  dodged: false,
  crouched: false,
  interacted: false,
};

function loadTutorialProgress(): TutorialProgress {
  try {
    const raw = window.localStorage.getItem(TUTORIAL_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TUTORIAL };
    const parsed = JSON.parse(raw) as Partial<TutorialProgress>;
    return {
      moved: Boolean(parsed.moved),
      looked: Boolean(parsed.looked),
      sprinted: Boolean(parsed.sprinted),
      jumped: Boolean(parsed.jumped),
      dodged: Boolean(parsed.dodged),
      crouched: Boolean(parsed.crouched),
      interacted: Boolean(parsed.interacted),
    };
  } catch {
    return { ...DEFAULT_TUTORIAL };
  }
}

function saveTutorialProgress(next: TutorialProgress): void {
  try {
    window.localStorage.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export const OBJECTIVE_COPY: Record<ObjectiveId, { label: string; detail: string }> = Object.fromEntries(
  Object.values(CHAPTER_ONE_OBJECTIVES).map((def) => [
    def.id,
    { label: def.chapter, detail: def.title },
  ]),
) as Record<ObjectiveId, { label: string; detail: string }>;

export interface GameStoreState {
  gameState: GameState;
  settingsReturnState: 'MAIN_MENU' | 'PAUSED';
  objective: ObjectiveId;
  completedObjectives: ObjectiveId[];
  recentlyCompletedObjective: ObjectiveId | null;
  interactionTarget: InteractionTargetId;
  bowExamined: boolean;
  bowAcquired: boolean;
  equippedWeapon: EquippedWeaponState;
  /** Temporary hold progress [0..1] for [HOLD E] Claim Divyadhanu */
  claimHoldProgress: number;
  /** Temporary skip hold progress [0..1] for [HOLD ESC] Skip Cinematic */
  skipHoldProgress: number;
  /** Active subtitle cue id or null */
  activeSubtitle: { speaker: string; hindi: string; english: string } | null;
  /** Whether cinematic widescreen letterboxing is visible */
  letterboxActive: boolean;
  /** Whether the post-cinematic Weapon Acquired banner is showing */
  weaponAcquiredBanner: boolean;
  /** Completed cinematic IDs preventing duplicate replay */
  completedCinematics: string[];
  /** Environmental consequence flags after weapon acquisition */
  environmentFlags: SaveEnvironmentFlags;
  /** Forearm divine markings intensity state */
  markingsState: MarkingsIntensityState;
  /** Optional spawn override when loading a checkpoint via Continue */
  pendingLoadSpawn: { position: [number, number, number]; yaw: number } | null;
  /** Save version bump so Main Menu refreshes Continue status */
  saveRevision: number;
  /** Seal gate message shown when player inspects the awakened doorway */
  gateMessageVisible: boolean;

  pointerLocked: boolean;
  pointerLockSupported: boolean;
  showDebug: boolean;
  showColliders: boolean;
  debugSkeleton: boolean;
  debugFootIK: boolean;
  debugTraversal: boolean;
  debugCameraRay: boolean;
  sessionId: number;
  tutorial: TutorialProgress;
  gameplayRevealed: boolean;

  setGameState: (next: GameState) => void;
  startNewGame: () => void;
  continueFromSave: (save: SaveDataV1) => void;
  completeAwakeningCinematic: () => void;
  beginGameplayFromIntro: () => void;
  startAcquisitionCinematic: () => boolean;
  finalizeAcquisition: (finalPos?: [number, number, number], finalYaw?: number) => void;
  setEquippedWeapon: (state: EquippedWeaponState) => void;
  setMarkingsState: (state: MarkingsIntensityState) => void;
  setClaimHoldProgress: (p: number) => void;
  setSkipHoldProgress: (p: number) => void;
  setActiveSubtitle: (sub: { speaker: string; hindi: string; english: string } | null) => void;
  setLetterboxActive: (active: boolean) => void;
  setWeaponAcquiredBanner: (visible: boolean) => void;
  setGateMessageVisible: (visible: boolean) => void;
  consumePendingLoadSpawn: () => void;
  bumpSaveRevision: () => void;
  clearRecentlyCompletedObjective: () => void;

  pauseGame: () => void;
  resumeGame: () => void;
  openSettingsFrom: (origin: 'MAIN_MENU' | 'PAUSED') => void;
  closeSettings: () => void;
  restartChapter: () => void;
  returnToMainMenu: () => void;
  setObjective: (objective: ObjectiveId) => void;
  advanceObjective: (target: ObjectiveId) => void;
  setInteractionTarget: (target: InteractionTargetId) => void;
  beginInteraction: (target: Exclude<InteractionTargetId, null>) => void;
  endInteraction: () => void;
  setPointerLocked: (locked: boolean) => void;
  setPointerLockSupported: (supported: boolean) => void;
  toggleDebug: () => void;
  toggleColliders: () => void;
  toggleDebugSkeleton: () => void;
  toggleDebugFootIK: () => void;
  toggleDebugTraversal: () => void;
  toggleDebugCameraRay: () => void;
  markTutorialStep: (key: keyof TutorialProgress) => void;
  resetTutorial: () => void;
  setGameplayRevealed: (revealed: boolean) => void;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  gameState: 'LOADING',
  settingsReturnState: 'MAIN_MENU',
  objective: 'explore_temple',
  completedObjectives: [],
  recentlyCompletedObjective: null,
  interactionTarget: null,
  bowExamined: false,
  bowAcquired: false,
  equippedWeapon: 'none',
  claimHoldProgress: 0,
  skipHoldProgress: 0,
  activeSubtitle: null,
  letterboxActive: false,
  weaponAcquiredBanner: false,
  completedCinematics: [],
  environmentFlags: createDefaultEnvFlags(false),
  markingsState: 'DORMANT',
  pendingLoadSpawn: null,
  saveRevision: 0,
  gateMessageVisible: false,

  pointerLocked: false,
  pointerLockSupported: typeof document !== 'undefined' && 'pointerLockElement' in document,
  showDebug: false,
  showColliders: false,
  debugSkeleton: false,
  debugFootIK: false,
  debugTraversal: false,
  debugCameraRay: false,
  sessionId: 0,
  tutorial: typeof window !== 'undefined' ? loadTutorialProgress() : { ...DEFAULT_TUTORIAL },
  gameplayRevealed: false,

  setGameState: (next) => set({ gameState: next }),

  startNewGame: () =>
    set((s) => ({
      gameState: 'NEW_GAME_CINEMATIC',
      objective: 'explore_temple',
      completedObjectives: [],
      recentlyCompletedObjective: null,
      interactionTarget: null,
      bowExamined: false,
      bowAcquired: false,
      equippedWeapon: 'none',
      claimHoldProgress: 0,
      skipHoldProgress: 0,
      activeSubtitle: null,
      letterboxActive: false,
      weaponAcquiredBanner: false,
      gateMessageVisible: false,
      completedCinematics: [],
      environmentFlags: createDefaultEnvFlags(false),
      markingsState: 'DORMANT',
      pendingLoadSpawn: null,
      gameplayRevealed: false,
      sessionId: s.sessionId + 1,
    })),

  continueFromSave: (save) =>
    set((s) => ({
      gameState: 'GAMEPLAY',
      objective: save.objective,
      completedObjectives: [...save.completedObjectives],
      recentlyCompletedObjective: null,
      interactionTarget: null,
      bowExamined: save.bowExamined,
      bowAcquired: save.bowAcquired,
      equippedWeapon: save.bowAcquired ? save.equippedWeapon : 'none',
      claimHoldProgress: 0,
      skipHoldProgress: 0,
      activeSubtitle: null,
      letterboxActive: false,
      weaponAcquiredBanner: false,
      gateMessageVisible: false,
      completedCinematics: [...save.completedCinematics],
      environmentFlags: { ...save.environmentFlags },
      markingsState: 'DORMANT',
      pendingLoadSpawn: { position: [...save.playerPosition], yaw: save.playerYaw },
      gameplayRevealed: true,
      pointerLocked: false,
      sessionId: s.sessionId + 1,
    })),

  completeAwakeningCinematic: () =>
    set((s) => (s.gameState === 'NEW_GAME_CINEMATIC' ? { gameState: 'CHAPTER_INTRO' } : s)),

  beginGameplayFromIntro: () =>
    set({
      gameState: 'GAMEPLAY',
      gameplayRevealed: true,
    }),

  startAcquisitionCinematic: () => {
    const s = get();
    if (
      s.bowAcquired ||
      s.completedCinematics.includes('weapon_acquisition') ||
      s.gameState === 'WEAPON_ACQUISITION_CINEMATIC'
    ) {
      return false;
    }
    set({
      gameState: 'WEAPON_ACQUISITION_CINEMATIC',
      interactionTarget: null,
      claimHoldProgress: 0,
      skipHoldProgress: 0,
      pointerLocked: false,
      letterboxActive: true,
      weaponAcquiredBanner: false,
      activeSubtitle: null,
    });
    return true;
  },

  finalizeAcquisition: (finalPos, finalYaw) => {
    const s = get();
    // Single authoritative idempotent finalization shared by normal completion & skip
    if (!s.bowAcquired) {
      const nextCompleted = Array.from(
        new Set<ObjectiveId>([
          ...s.completedObjectives,
          'explore_temple',
          'approach_altar',
          'examine_bow',
          'claim_bow',
        ]),
      );
      const nextCinematics = Array.from(
        new Set([...s.completedCinematics, 'weapon_acquisition']),
      );
      checkpointManager.saveAcquisitionCheckpoint({
        position: finalPos,
        yaw: finalYaw,
        completedObjectives: nextCompleted,
        equippedWeapon: 'divyadhanu_hand',
      });

      set({
        gameState: 'GAMEPLAY',
        bowAcquired: true,
        bowExamined: true,
        equippedWeapon: 'divyadhanu_hand',
        objective: 'discover_disturbance',
        completedObjectives: nextCompleted,
        recentlyCompletedObjective: 'claim_bow',
        completedCinematics: nextCinematics,
        environmentFlags: createDefaultEnvFlags(true),
        markingsState: 'DORMANT',
        claimHoldProgress: 0,
        skipHoldProgress: 0,
        activeSubtitle: null,
        letterboxActive: false,
        interactionTarget: null,
        saveRevision: s.saveRevision + 1,
      });
    } else if (s.gameState === 'WEAPON_ACQUISITION_CINEMATIC') {
      set({
        gameState: 'GAMEPLAY',
        claimHoldProgress: 0,
        skipHoldProgress: 0,
        activeSubtitle: null,
        letterboxActive: false,
        interactionTarget: null,
      });
    }
  },

  setEquippedWeapon: (state) => {
    const s = get();
    if (!s.bowAcquired && state !== 'none') return;
    set({ equippedWeapon: state });
  },

  setMarkingsState: (state) => set({ markingsState: state }),
  setClaimHoldProgress: (p) =>
    set((s) => (Math.abs(s.claimHoldProgress - p) < 0.005 && p !== 0 && p !== 1 ? s : { claimHoldProgress: Math.max(0, Math.min(1, p)) })),
  setSkipHoldProgress: (p) =>
    set((s) => (Math.abs(s.skipHoldProgress - p) < 0.005 && p !== 0 && p !== 1 ? s : { skipHoldProgress: Math.max(0, Math.min(1, p)) })),
  setActiveSubtitle: (sub) => set({ activeSubtitle: sub }),
  setLetterboxActive: (active) => set((s) => (s.letterboxActive === active ? s : { letterboxActive: active })),
  setWeaponAcquiredBanner: (visible) => set((s) => (s.weaponAcquiredBanner === visible ? s : { weaponAcquiredBanner: visible })),
  setGateMessageVisible: (visible) => set({ gateMessageVisible: visible }),
  consumePendingLoadSpawn: () => set({ pendingLoadSpawn: null }),
  bumpSaveRevision: () => set((s) => ({ saveRevision: s.saveRevision + 1 })),
  clearRecentlyCompletedObjective: () => set({ recentlyCompletedObjective: null }),

  pauseGame: () =>
    set((s) => (s.gameState === 'GAMEPLAY' ? { gameState: 'PAUSED', pointerLocked: false } : s)),

  resumeGame: () =>
    set((s) => (s.gameState === 'PAUSED' ? { gameState: 'GAMEPLAY' } : s)),

  openSettingsFrom: (origin) =>
    set({
      gameState: 'SETTINGS',
      settingsReturnState: origin,
      pointerLocked: false,
    }),

  closeSettings: () =>
    set((s) => ({
      gameState: s.settingsReturnState,
    })),

  restartChapter: () =>
    set((s) => ({
      gameState: 'GAMEPLAY',
      objective: 'explore_temple',
      completedObjectives: [],
      recentlyCompletedObjective: null,
      interactionTarget: null,
      bowExamined: false,
      bowAcquired: false,
      equippedWeapon: 'none',
      claimHoldProgress: 0,
      skipHoldProgress: 0,
      activeSubtitle: null,
      letterboxActive: false,
      weaponAcquiredBanner: false,
      gateMessageVisible: false,
      completedCinematics: [],
      environmentFlags: createDefaultEnvFlags(false),
      markingsState: 'DORMANT',
      pendingLoadSpawn: null,
      gameplayRevealed: true,
      pointerLocked: false,
      sessionId: s.sessionId + 1,
    })),

  returnToMainMenu: () =>
    set((s) => ({
      gameState: 'MAIN_MENU',
      settingsReturnState: 'MAIN_MENU',
      interactionTarget: null,
      claimHoldProgress: 0,
      skipHoldProgress: 0,
      activeSubtitle: null,
      letterboxActive: false,
      weaponAcquiredBanner: false,
      gateMessageVisible: false,
      pointerLocked: false,
      showColliders: false,
      gameplayRevealed: false,
      saveRevision: s.saveRevision + 1,
      sessionId: s.sessionId + 1,
    })),

  setObjective: (objective) =>
    set((s) => (s.objective === objective ? s : { objective })),

  advanceObjective: (target) => {
    const s = get();
    const res = QuestManager.completeAndAdvance(s.objective, target, s.completedObjectives);
    if (res.objective !== s.objective || res.newlyCompleted) {
      set({
        objective: res.objective,
        completedObjectives: res.completed,
        recentlyCompletedObjective: res.newlyCompleted,
      });
    }
  },

  setInteractionTarget: (target) =>
    set((s) => (s.interactionTarget === target ? s : { interactionTarget: target })),

  beginInteraction: (target) => {
    const s = get();
    if (target === 'divyadhanu') {
      const adv = QuestManager.completeAndAdvance(s.objective, 'claim_bow', s.completedObjectives);
      set({
        gameState: 'INTERACTION',
        interactionTarget: target,
        bowExamined: true,
        objective: adv.objective,
        completedObjectives: adv.completed,
        recentlyCompletedObjective: adv.newlyCompleted,
        pointerLocked: false,
      });
    } else if (target === 'sealed_gate') {
      set({
        gateMessageVisible: true,
        pointerLocked: false,
      });
    }
  },

  endInteraction: () =>
    set((s) => (s.gameState === 'INTERACTION' ? { gameState: 'GAMEPLAY' } : s)),

  setPointerLocked: (locked) =>
    set((s) => (s.pointerLocked === locked ? s : { pointerLocked: locked })),

  setPointerLockSupported: (supported) =>
    set((s) => (s.pointerLockSupported === supported ? s : { pointerLockSupported: supported })),

  toggleDebug: () => set((s) => ({ showDebug: !s.showDebug })),
  toggleColliders: () => set((s) => ({ showColliders: !s.showColliders })),
  toggleDebugSkeleton: () => set((s) => ({ debugSkeleton: !s.debugSkeleton })),
  toggleDebugFootIK: () => set((s) => ({ debugFootIK: !s.debugFootIK })),
  toggleDebugTraversal: () => set((s) => ({ debugTraversal: !s.debugTraversal })),
  toggleDebugCameraRay: () => set((s) => ({ debugCameraRay: !s.debugCameraRay })),

  markTutorialStep: (key) => {
    const current = get().tutorial;
    if (current[key]) return;
    const next: TutorialProgress = { ...current, [key]: true };
    saveTutorialProgress(next);
    set({ tutorial: next });
  },

  resetTutorial: () => {
    const fresh = { ...DEFAULT_TUTORIAL };
    saveTutorialProgress(fresh);
    set({ tutorial: fresh });
  },

  setGameplayRevealed: (revealed) => set({ gameplayRevealed: revealed }),
}));

export function isGameplayMountedState(state: GameState): boolean {
  return (
    state === 'CHAPTER_INTRO' ||
    state === 'GAMEPLAY' ||
    state === 'PAUSED' ||
    state === 'INTERACTION' ||
    state === 'WEAPON_ACQUISITION_CINEMATIC' ||
    (state === 'SETTINGS' && useGameStore.getState().settingsReturnState === 'PAUSED')
  );
}
