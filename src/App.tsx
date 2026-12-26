import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GraphicsPreset, LoadingProgress, MenuScreen } from './types/game';
import { initializeSceneAssets } from './systems/assetManager';
import { saveManager } from './systems/SaveManager';
import { disposeAllCachedTextures } from './utils/textures';
import { soundEngine } from './audio/SoundEngine';
import { useSettings } from './hooks/useSettings';
import { useMenuNavigation } from './hooks/useMenuNavigation';
import { useGameStore } from './stores/gameStore';
import { usePlayerStore } from './stores/playerStore';
import { SceneCanvas } from './scenes/MainMenuScene/SceneCanvas';
import { LoadingScreen } from './ui/LoadingScreen';
import { MainMenuOverlay, MenuItemDef } from './ui/MainMenuOverlay';
import { ChapterIntroScreen } from './ui/ChapterIntroScreen';
import { ChaptersScreen } from './ui/ChaptersScreen';
import { SettingsScreen } from './ui/SettingsScreen';
import { CreditsScreen } from './ui/CreditsScreen';
import { ExitConfirmModal, ExitedScreen } from './ui/ExitModal';
import { GameplayHUD } from './ui/GameplayHUD';
import { InteractionPrompt } from './ui/InteractionPrompt';
import { TutorialHints } from './ui/TutorialHints';
import { PauseMenu } from './ui/PauseMenu';
import { DebugOverlay } from './ui/DebugOverlay';
import { SubtitleDisplay } from './ui/SubtitleDisplay';
import { CinematicSkip } from './ui/CinematicSkip';
import { WeaponAcquired } from './ui/WeaponAcquired';
import { CinematicLetterbox } from './cinematics/CinematicLetterbox';
import { OrnamentalDivider } from './ui/GameIcons';

export default function App() {
  const {
    settings,
    updateSetting,
    applyPreset,
    toggleFullscreen,
    toggleMute,
    resetDefaults,
  } = useSettings();

  const gameState = useGameStore((s) => s.gameState);
  const setGameState = useGameStore((s) => s.setGameState);
  const startNewGameStore = useGameStore((s) => s.startNewGame);
  const continueFromSave = useGameStore((s) => s.continueFromSave);
  const saveRevision = useGameStore((s) => s.saveRevision);
  const bumpSaveRevision = useGameStore((s) => s.bumpSaveRevision);
  const completeAwakeningCinematic = useGameStore((s) => s.completeAwakeningCinematic);
  const beginGameplayFromIntro = useGameStore((s) => s.beginGameplayFromIntro);
  const resumeGame = useGameStore((s) => s.resumeGame);
  const openSettingsFrom = useGameStore((s) => s.openSettingsFrom);
  const closeSettings = useGameStore((s) => s.closeSettings);
  const restartChapter = useGameStore((s) => s.restartChapter);
  const returnToMainMenu = useGameStore((s) => s.returnToMainMenu);
  const settingsReturnState = useGameStore((s) => s.settingsReturnState);

  const [loading, setLoading] = useState<LoadingProgress>({
    progress: 8,
    stage: 'Awakening the mountain sanctuary',
    ready: false,
  });
  const [activeIndex, setActiveIndex] = useState(0);
  const [newGameConfirmOpen, setNewGameConfirmOpen] = useState(false);
  const transitionTimerRef = useRef<number | null>(null);

  const hasSave = useMemo(() => {
    void saveRevision;
    return saveManager.hasValidSave();
  }, [saveRevision]);

  // Derive legacy MenuScreen string for useMenuNavigation
  const legacyScreen: MenuScreen =
    gameState === 'MAIN_MENU'
      ? 'title'
      : gameState === 'NEW_GAME_CINEMATIC'
        ? 'transitioning'
        : gameState === 'CHAPTER_INTRO'
          ? 'chapter_intro'
          : gameState === 'CHAPTERS'
            ? 'chapters'
            : gameState === 'SETTINGS'
              ? 'settings'
              : gameState === 'CREDITS'
                ? 'credits'
                : gameState === 'EXIT_CONFIRM'
                  ? 'exit_confirm'
                  : gameState === 'EXITED'
                    ? 'exited'
                    : 'title';

  const menuNavActive =
    !newGameConfirmOpen &&
    (gameState === 'MAIN_MENU' ||
      gameState === 'NEW_GAME_CINEMATIC' ||
      gameState === 'CHAPTERS' ||
      gameState === 'CREDITS' ||
      gameState === 'EXIT_CONFIRM' ||
      gameState === 'EXITED' ||
      (gameState === 'SETTINGS' && settingsReturnState === 'MAIN_MENU'));

  const menuItems = useMemo<MenuItemDef[]>(
    () => [
      { id: 'new_game', label: 'NEW GAME' },
      {
        id: 'continue',
        label: 'CONTINUE',
        disabled: !hasSave,
        hint: !hasSave ? 'NO SAVE' : undefined,
      },
      { id: 'chapters', label: 'CHAPTERS' },
      { id: 'settings', label: 'SETTINGS' },
      { id: 'credits', label: 'CREDITS' },
      { id: 'exit', label: 'EXIT' },
    ],
    [hasSave],
  );

  const disabledIndices = useMemo(
    () => menuItems.map((m, i) => (m.disabled ? i : -1)).filter((i) => i >= 0),
    [menuItems],
  );

  // Real staged asset initialization on boot
  useEffect(() => {
    let active = true;
    void initializeSceneAssets((state) => {
      if (!active) return;
      setLoading(state);
      if (state.ready && useGameStore.getState().gameState === 'LOADING') {
        setGameState('MAIN_MENU');
      }
    });
    return () => {
      active = false;
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      disposeAllCachedTextures();
      soundEngine.dispose();
    };
  }, [setGameState]);

  // Unlock ambient Web Audio on first user pointer interaction
  useEffect(() => {
    const unlockAudio = () => {
      soundEngine.unlock();
      soundEngine.setVolume(settings.volume);
      soundEngine.setMuted(settings.muted);
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    return () => window.removeEventListener('pointerdown', unlockAudio);
  }, [settings.volume, settings.muted]);

  const startNewGameTransition = useCallback(() => {
    if (useGameStore.getState().gameState === 'NEW_GAME_CINEMATIC') return;
    soundEngine.playNewGameChime();
    startNewGameStore();
  }, [startNewGameStore]);

  const handleConfirmResetNewGame = useCallback(() => {
    saveManager.clear();
    bumpSaveRevision();
    setNewGameConfirmOpen(false);
    startNewGameTransition();
  }, [bumpSaveRevision, startNewGameTransition]);

  const handleContinueGame = useCallback(() => {
    const save = saveManager.load();
    if (!save) {
      bumpSaveRevision();
      return;
    }
    soundEngine.unlock();
    soundEngine.playConfirm();
    usePlayerStore.getState().resetSnapshot();
    continueFromSave(save);
  }, [continueFromSave, bumpSaveRevision]);

  const handleAwakeningComplete = useCallback(() => {
    completeAwakeningCinematic();
  }, [completeAwakeningCinematic]);

  const handleBeginGameplay = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playConfirm();
    soundEngine.cancelAwakeningSequence();
    usePlayerStore.getState().resetSnapshot();
    beginGameplayFromIntro();
  }, [beginGameplayFromIntro]);

  const handleReturnToTitle = useCallback(() => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    soundEngine.cancelAwakeningSequence();
    usePlayerStore.getState().resetSnapshot();
    returnToMainMenu();
  }, [returnToMainMenu]);

  const handleRestartChapter = useCallback(() => {
    usePlayerStore.getState().resetSnapshot();
    restartChapter();
  }, [restartChapter]);

  const handleSelectMenu = useCallback(
    (idx: number) => {
      const item = menuItems[idx];
      if (!item || item.disabled) return;
      switch (item.id) {
        case 'new_game':
          if (saveManager.hasValidSave()) {
            soundEngine.playConfirm();
            setNewGameConfirmOpen(true);
          } else {
            startNewGameTransition();
          }
          break;
        case 'continue':
          handleContinueGame();
          break;
        case 'chapters':
          soundEngine.playConfirm();
          setGameState('CHAPTERS');
          break;
        case 'settings':
          soundEngine.playConfirm();
          openSettingsFrom('MAIN_MENU');
          break;
        case 'credits':
          soundEngine.playConfirm();
          setGameState('CREDITS');
          break;
        case 'exit':
          soundEngine.playConfirm();
          setGameState('EXIT_CONFIRM');
          break;
      }
    },
    [menuItems, startNewGameTransition, handleContinueGame, setGameState, openSettingsFrom],
  );

  const handleMenuEscape = useCallback(() => {
    const gs = useGameStore.getState();
    if (gs.gameState === 'WEAPON_ACQUISITION_CINEMATIC') return;
    if (newGameConfirmOpen) {
      setNewGameConfirmOpen(false);
    } else if (gs.gameState === 'MAIN_MENU') {
      setGameState('EXIT_CONFIRM');
    } else if (gs.gameState === 'NEW_GAME_CINEMATIC') {
      soundEngine.cancelAwakeningSequence();
      completeAwakeningCinematic();
    } else if (gs.gameState === 'SETTINGS') {
      closeSettings();
    } else {
      handleReturnToTitle();
    }
  }, [newGameConfirmOpen, setGameState, completeAwakeningCinematic, closeSettings, handleReturnToTitle]);

  useMenuNavigation({
    enabled: menuNavActive,
    screen: legacyScreen,
    itemCount: menuItems.length,
    activeIndex,
    disabledIndices,
    setActiveIndex,
    onSelect: handleSelectMenu,
    onEscape: handleMenuEscape,
  });

  const handleExitConfirm = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Safe fallback in sandboxed frames
    }
    soundEngine.setBowSurge(0);
    setGameState('EXITED');
  }, [setGameState]);

  const handleAutoDowngrade = useCallback(
    (next: GraphicsPreset) => {
      applyPreset(next);
    },
    [applyPreset],
  );

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#090b12]">
      {/* Full-viewport real-time 3D scene */}
      {gameState !== 'EXITED' && (
        <SceneCanvas
          settings={settings}
          isTransitioning={gameState === 'NEW_GAME_CINEMATIC'}
          isChapterIntro={gameState === 'CHAPTER_INTRO'}
          onAwakeningComplete={handleAwakeningComplete}
          onAutoDowngrade={handleAutoDowngrade}
        />
      )}

      {/* Subtle ESC skip whisper during the 8-second Weapon Awakening cinematic */}
      <div
        className={`fixed bottom-7 right-9 z-20 pointer-events-none transition-opacity duration-500 ${
          gameState === 'NEW_GAME_CINEMATIC' ? 'opacity-70' : 'opacity-0'
        }`}
      >
        <span className="font-display text-[10px] tracking-[0.28em] text-[#e6d5b8]">
          ESC TO SKIP
        </span>
      </div>

      {/* Primary AAA Main Menu Overlay */}
      <MainMenuOverlay
        items={menuItems}
        activeIndex={activeIndex}
        visible={loading.ready && gameState === 'MAIN_MENU'}
        muted={settings.muted}
        onHover={setActiveIndex}
        onSelect={handleSelectMenu}
        onToggleMute={toggleMute}
      />

      {/* Chapter I Transition Screen */}
      <ChapterIntroScreen
        visible={gameState === 'CHAPTER_INTRO'}
        onBegin={handleBeginGameplay}
        onReturn={handleReturnToTitle}
      />

      {/* Cinematic widescreen letterboxing, bilingual subtitles, skip prompt & acquisition banner */}
      <CinematicLetterbox />
      <SubtitleDisplay subtitleLanguage={settings.subtitleLanguage} />
      <CinematicSkip />
      <WeaponAcquired />

      {/* Playable Exploration HUD, Prompts, Hints & Hidden F3 Debug */}
      <GameplayHUD />
      <InteractionPrompt />
      <TutorialHints />
      <DebugOverlay />

      {/* Pause Menu */}
      <PauseMenu
        onResume={resumeGame}
        onSettings={() => openSettingsFrom('PAUSED')}
        onRestart={handleRestartChapter}
        onReturnToMenu={handleReturnToTitle}
      />

      {/* Chapters Archive Screen */}
      <ChaptersScreen
        visible={gameState === 'CHAPTERS'}
        onBack={handleReturnToTitle}
        onPreviewChapter1={startNewGameTransition}
      />

      {/* Persistent Settings Screen (shared by Main Menu & Pause Menu) */}
      <SettingsScreen
        visible={gameState === 'SETTINGS'}
        settings={settings}
        onUpdate={updateSetting}
        onApplyPreset={applyPreset}
        onToggleFullscreen={toggleFullscreen}
        onReset={resetDefaults}
        onBack={closeSettings}
      />

      {/* Cinematic Credits */}
      <CreditsScreen
        visible={gameState === 'CREDITS'}
        onBack={handleReturnToTitle}
      />

      {/* Exit Confirmation & Browser-Compatible Farewell */}
      <ExitConfirmModal
        visible={gameState === 'EXIT_CONFIRM'}
        onConfirm={handleExitConfirm}
        onCancel={handleReturnToTitle}
      />
      <ExitedScreen visible={gameState === 'EXITED'} onRestart={handleReturnToTitle} />

      {/* New Game Overwrite Confirmation Modal when valid save exists */}
      {newGameConfirmOpen && (
        <div
          data-ui-overlay="true"
          className="fixed inset-0 z-40 flex items-center justify-center px-6 bg-black/65 backdrop-blur-sm"
        >
          <div className="max-w-md w-full bg-[#090b12]/95 border border-[#c89b49]/50 p-7 text-center shadow-[0_24px_64px_rgba(0,0,0,0.85)]">
            <p className="font-ui text-[10px] tracking-[0.34em] text-[#c9a054] uppercase">
              Existing Progress Found
            </p>
            <h3 className="mt-1 font-display text-2xl tracking-[0.2em] gold-metal-text">
              NEW GAME
            </h3>
            <OrnamentalDivider className="w-40 mx-auto my-4" />
            <p className="font-prose text-base text-[#e6dac6]/92 leading-relaxed">
              Reset progress and start a new journey?
            </p>
            <div className="mt-6 flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setNewGameConfirmOpen(false)}
                className="px-5 py-2 border border-white/20 hover:border-[#c89b49]/50 font-display text-[11px] tracking-[0.22em] text-[#cbbda4] hover:text-[#f2e5ce] transition-colors cursor-pointer"
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={handleConfirmResetNewGame}
                className="px-5 py-2 border border-[#e6bf72] bg-[#c89b49]/20 hover:bg-[#c89b49]/32 font-display text-[11px] tracking-[0.22em] text-[#fff1c9] transition-colors cursor-pointer"
              >
                RESET &amp; BEGIN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Initial Staged Loading Curtain */}
      <LoadingScreen loading={loading} visible={!loading.ready} />
    </main>
  );
}
