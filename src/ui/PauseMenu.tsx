import { useState } from 'react';
import { soundEngine } from '../audio/SoundEngine';
import { useGameStore } from '../stores/gameStore';
import { OrnamentalDivider } from './GameIcons';

interface PauseMenuProps {
  onResume: () => void;
  onSettings: () => void;
  onRestart: () => void;
  onReturnToMenu: () => void;
}

export function PauseMenu({
  onResume,
  onSettings,
  onRestart,
  onReturnToMenu,
}: PauseMenuProps) {
  const gameState = useGameStore((s) => s.gameState);
  const [confirmAction, setConfirmAction] = useState<'restart' | 'menu' | null>(null);

  if (gameState !== 'PAUSED') return null;

  const btnClass =
    'w-72 py-3 border border-[#c89b49]/35 hover:border-[#f2cf84] bg-[#0b0e17]/75 hover:bg-[#c89b49]/15 text-[#eadbc0] hover:text-[#fff3cf] font-display text-xs tracking-[0.28em] transition-all duration-200 cursor-pointer';

  return (
    <div
      data-ui-overlay="true"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080f]/72 backdrop-blur-sm select-none"
    >
      <div className="flex flex-col items-center text-center px-8 py-10 max-w-md w-full">
        <p className="font-ui text-[10px] tracking-[0.34em] text-[#c9a054]">CHAPTER I</p>
        <h2 className="mt-2 font-display text-4xl tracking-[0.24em] gold-metal-text">PAUSED</h2>
        <OrnamentalDivider centered className="w-56 my-6" />

        {confirmAction === null ? (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playConfirm();
                onResume();
              }}
              className={btnClass}
            >
              RESUME
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playConfirm();
                onSettings();
              }}
              className={btnClass}
            >
              SETTINGS
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playHover();
                setConfirmAction('restart');
              }}
              className={btnClass}
            >
              RESTART CHAPTER
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playHover();
                setConfirmAction('menu');
              }}
              className={btnClass}
            >
              RETURN TO MAIN MENU
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-5">
            <p className="font-prose text-lg text-[#e3d7c4]">
              {confirmAction === 'restart'
                ? 'Restart Chapter I from the temple entrance?'
                : 'Return to the main menu? Unsaved progress will reset.'}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playConfirm();
                  const action = confirmAction;
                  setConfirmAction(null);
                  if (action === 'restart') onRestart();
                  else onReturnToMenu();
                }}
                className="px-6 py-2.5 border border-[#f2cf84] bg-[#c89b49]/25 text-[#fff1c9] font-display text-xs tracking-[0.24em] cursor-pointer"
              >
                CONFIRM
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playHover();
                  setConfirmAction(null);
                }}
                className="px-6 py-2.5 border border-white/20 text-[#cfc4b2] hover:border-white/40 font-display text-xs tracking-[0.24em] cursor-pointer"
              >
                CANCEL
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
