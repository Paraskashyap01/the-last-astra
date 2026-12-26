import { useEffect } from 'react';
import { AstraCrest, OrnamentalDivider } from './GameIcons';

interface ChapterIntroScreenProps {
  visible: boolean;
  onBegin: () => void;
  onReturn: () => void;
}

export function ChapterIntroScreen({ visible, onBegin, onReturn }: ChapterIntroScreenProps) {
  useEffect(() => {
    if (!visible) return;
    let armed = false;
    const armTimer = window.setTimeout(() => {
      armed = true;
    }, 380);

    const handleKey = (e: KeyboardEvent) => {
      if (!armed) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        onReturn();
        return;
      }
      e.preventDefault();
      onBegin();
    };

    window.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(armTimer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [visible, onBegin, onReturn]);

  return (
    <div
      onClick={() => {
        if (visible) onBegin();
      }}
      className={`fixed inset-0 z-30 flex flex-col items-center justify-center px-8 text-center transition-opacity duration-1000 select-none ${
        visible ? 'opacity-100 pointer-events-auto cursor-pointer' : 'opacity-0 pointer-events-none'
      }`}
      style={{
        background:
          'radial-gradient(ellipse at 50% 45%, rgba(28,20,10,0.78) 0%, rgba(7,9,15,0.95) 68%, rgba(4,5,9,0.99) 100%)',
      }}
    >
      <div className="max-w-xl flex flex-col items-center">
        <AstraCrest className="w-12 h-12 text-[#e6bf72] mb-5" />

        <p className="font-display text-sm sm:text-base tracking-[0.4em] text-[#c9a054]">
          CHAPTER I
        </p>

        <h2 className="mt-3 font-display text-4xl sm:text-5xl lg:text-6xl tracking-[0.18em] gold-metal-text">
          THE FORGOTTEN TEMPLE
        </h2>

        <p className="mt-3 font-ui text-[11px] uppercase tracking-[0.34em] text-[#b8a582]/85">
          Garhwal Himalayas
        </p>

        <OrnamentalDivider centered className="w-80 my-7" />

        <p className="font-prose italic text-lg sm:text-xl leading-relaxed text-[#e3d7c4]/92 max-w-lg">
          &ldquo;For centuries, the mountains guarded a secret that even the gods had chosen to
          forget.&rdquo;
        </p>

        <div className="mt-12 flex flex-col items-center gap-4">
          <span className="font-display text-xs tracking-[0.34em] text-[#f2cf84] animate-pulse">
            PRESS ANY KEY TO BEGIN
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReturn();
            }}
            className="mt-2 px-5 py-1.5 text-[10px] font-display tracking-[0.26em] text-[#9e9381] hover:text-[#e8d2a2] transition-colors cursor-pointer"
          >
            RETURN TO MENU
          </button>
        </div>
      </div>
    </div>
  );
}
