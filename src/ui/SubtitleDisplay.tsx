import { SubtitleLanguage } from '../types/game';
import { useGameStore } from '../stores/gameStore';

interface SubtitleDisplayProps {
  subtitleLanguage: SubtitleLanguage;
}

/**
 * Centered bottom bilingual subtitle bar (Hindi Devanagari or English)
 * displayed cleanly above the cinematic letterbox bar.
 */
export function SubtitleDisplay({ subtitleLanguage }: SubtitleDisplayProps) {
  const activeSubtitle = useGameStore((s) => s.activeSubtitle);
  const letterboxActive = useGameStore((s) => s.letterboxActive);

  if (subtitleLanguage === 'off' || !activeSubtitle) return null;

  const isHindi = subtitleLanguage === 'hindi';
  const primaryText = isHindi ? activeSubtitle.hindi : activeSubtitle.english;
  const secondaryText = isHindi ? activeSubtitle.english : null;

  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 z-[35] pointer-events-none select-none w-[min(92vw,760px)] text-center px-4 transition-all duration-500 ${
        letterboxActive ? 'bottom-[calc(max(5.5vh,36px)+1.25rem)]' : 'bottom-12'
      }`}
    >
      <div className="inline-block px-6 py-2.5 bg-[#070910]/72 backdrop-blur-[2px] border-x border-[#c89b49]/25">
        <p className="font-display text-[10px] tracking-[0.3em] text-[#d9b263]/90 uppercase mb-1">
          {activeSubtitle.speaker}
        </p>
        <p
          className={`${
            isHindi
              ? 'font-devanagari text-lg sm:text-xl font-medium tracking-wide'
              : 'font-prose italic text-lg sm:text-xl tracking-wide'
          } text-[#f4ead7] leading-snug drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]`}
        >
          {primaryText}
        </p>
        {secondaryText && (
          <p className="mt-1 font-prose italic text-xs sm:text-sm text-[#cbbda4]/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
            {secondaryText}
          </p>
        )}
      </div>
    </div>
  );
}
