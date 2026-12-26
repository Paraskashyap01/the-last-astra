import { AstraCrest, OrnamentalDivider } from './GameIcons';
import { soundEngine } from '../audio/SoundEngine';

interface ExitConfirmModalProps {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ExitConfirmModal({
  visible,
  onConfirm,
  onCancel,
}: ExitConfirmModalProps) {
  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center px-6"
      style={{ backgroundColor: 'rgba(5, 7, 12, 0.78)' }}
    >
      <div className="max-w-md w-full border border-[#c89b49]/40 bg-[#0b0e18] px-8 py-10 text-center">
        <AstraCrest className="w-9 h-9 text-[#d9ab56] mx-auto mb-4" />
        <h3 className="font-display text-2xl tracking-[0.22em] text-[#f2dfae]">
          LEAVE SANCTUARY?
        </h3>
        <OrnamentalDivider centered className="w-48 mx-auto my-4" />
        <p className="font-prose text-lg text-[#c7bba6]">
          Return to the silent threshold and exit the title screen?
        </p>

        <div className="mt-8 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.playHover();
              onCancel();
            }}
            className="px-6 py-2.5 border border-white/20 hover:border-white/45 text-xs font-display tracking-[0.22em] text-[#d5cab6] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            CANCEL
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playConfirm();
              onConfirm();
            }}
            className="px-6 py-2.5 border border-[#e6bf72] bg-[#c89b49]/20 hover:bg-[#c89b49]/35 text-xs font-display tracking-[0.22em] text-[#fff0c8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            EXIT
          </button>
        </div>
      </div>
    </div>
  );
}

export function ExitedScreen({
  visible,
  onRestart,
}: {
  visible: boolean;
  onRestart: () => void;
}) {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center bg-[#06080e]">
      <AstraCrest className="w-12 h-12 text-[#b88f46] mb-6 opacity-80" />
      <h2 className="font-display text-3xl sm:text-4xl tracking-[0.26em] gold-metal-text">
        THE LAST ASTRA
      </h2>
      <OrnamentalDivider centered className="w-56 my-5" />
      <p className="font-prose italic text-lg text-[#b3a691]">
        “The sanctuary awaits your return.”
      </p>
      <button
        type="button"
        onClick={() => {
          soundEngine.unlock();
          soundEngine.playConfirm();
          onRestart();
        }}
        className="mt-10 px-7 py-2.5 border border-[#c89b49]/50 hover:border-[#f2cf84] text-xs font-display tracking-[0.26em] text-[#e8d4a6] hover:text-[#fff1c9] transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        ENTER TITLE SCREEN
      </button>
    </div>
  );
}
