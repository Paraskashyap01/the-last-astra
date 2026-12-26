import { create } from 'zustand';

export type GameState =
  | 'LOADING'
  | 'MAIN_MENU'
  | 'NEW_GAME_CINEMATIC'
  | 'CHAPTER_INTRO'
  | 'GAMEPLAY'
  | 'PAUSED'
  | 'SETTINGS'
  | 'INTERACTION'
  | 'CHAPTERS'
  | 'CREDITS'
  | 'EXIT_CONFIRM'
  | 'EXITED';

export type ObjectiveId = 'approach_altar' | 'examine_bow' | 'weapon_awakened';

export type InteractionTargetId = 'divyadhanu' | null;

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

export const OBJECTIVE_COPY: Record<ObjectiveId, { label: string; detail: string }> = {
  approach_altar: {
    label: 'THE FORGOTTEN TEMPLE',
    detail: 'Approach the sacred altar.',
  },
  examine_bow: {
    label: 'THE FORGOTTEN TEMPLE',
    detail: 'Examine the mysterious weapon.',
  },
  weapon_awakened: {
    label: 'DIVYADHANU',
    detail: 'The ancient weapon has awakened.',
  },
};

export interface GameStoreState {
  gameState: GameState;
  settingsReturnState: 'MAIN_MENU' | 'PAUSED';
  objective: ObjectiveId;
  interactionTarget: InteractionTargetId;
  bowExamined: boolean;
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
  /** True once Chapter I reveal fade-in has completed */
  gameplayRevealed: boolean;

  setGameState: (next: GameState) => void;
  startNewGame: () => void;
  completeAwakeningCinematic: () => void;
  beginGameplayFromIntro: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  openSettingsFrom: (origin: 'MAIN_MENU' | 'PAUSED') => void;
  closeSettings: () => void;
  restartChapter: () => void;
  returnToMainMenu: () => void;
  setObjective: (objective: ObjectiveId) => void;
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
  objective: 'approach_altar',
  interactionTarget: null,
  bowExamined: false,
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
      objective: 'approach_altar',
      interactionTarget: null,
      bowExamined: false,
      gameplayRevealed: false,
      sessionId: s.sessionId + 1,
    })),

  completeAwakeningCinematic: () =>
    set((s) => (s.gameState === 'NEW_GAME_CINEMATIC' ? { gameState: 'CHAPTER_INTRO' } : s)),

  beginGameplayFromIntro: () =>
    set({
      gameState: 'GAMEPLAY',
      gameplayRevealed: true,
    }),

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
      objective: 'approach_altar',
      interactionTarget: null,
      bowExamined: false,
      gameplayRevealed: true,
      pointerLocked: false,
      sessionId: s.sessionId + 1,
    })),

  returnToMainMenu: () =>
    set((s) => ({
      gameState: 'MAIN_MENU',
      settingsReturnState: 'MAIN_MENU',
      objective: 'approach_altar',
      interactionTarget: null,
      pointerLocked: false,
      showColliders: false,
      gameplayRevealed: false,
      sessionId: s.sessionId + 1,
    })),

  setObjective: (objective) =>
    set((s) => (s.objective === objective ? s : { objective })),

  setInteractionTarget: (target) =>
    set((s) => (s.interactionTarget === target ? s : { interactionTarget: target })),

  beginInteraction: (target) =>
    set({
      gameState: 'INTERACTION',
      interactionTarget: target,
      bowExamined: target === 'divyadhanu' ? true : get().bowExamined,
      objective: target === 'divyadhanu' ? 'weapon_awakened' : get().objective,
      pointerLocked: false,
    }),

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
    (state === 'SETTINGS' && useGameStore.getState().settingsReturnState === 'PAUSED')
  );
}
