import { useGameStore } from '../stores/gameStore';

const RADIUS = 11;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Subtle bottom-right circular golden HOLD ESC TO SKIP indicator shown strictly
 * during the 30-second WEAPON_ACQUISITION_CINEMATIC sequence.
 */
export function CinematicSkip() {
  const gameState = useGameStore((s) => s.gameState);
  const skipHoldProgress = useGameStore((s) => s.skipHoldProgress);

  if (gameState !== 'WEAPON_ACQUISITION_CINEMATIC') return null;

  const clamped = Math.max(0, Math.min(1, skipHoldProgress));
  const offset = CIRCUMFERENCE * (1 - clamped);

  return (
    <div
      className="fixed right-7 z-[36] pointer-events-none select-none flex items-center gap-2.5 transition-opacity duration-300"
      style={{ bottom: 'calc(max(5.5vh, 36px) * 0.5 - 14px)' }}
    >
      <div className="relative w-7 h-7 inline-flex items-center justify-center shrink-0">
        <svg className="absolute inset-0 w-7 h-7 -rotate-90" viewBox="0 0 28 28">
          <circle
            cx="14"
            cy="14"
            r={RADIUS}
            fill="none"
            stroke="rgba(230,191,114,0.25)"
            strokeWidth="2"
          />
          <circle
            cx="14"
            cy="14"
            r={RADIUS}
            fill="none"
            stroke="#f2cf84"
            strokeWidth="2"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <span className="font-ui text-[7px] font-semibold tracking-wider text-[#f3e5c9]">
          ESC
        </span>
      </div>
      <span className="font-display text-[10px] tracking-[0.26em] text-[#e6d5b8]/85 whitespace-nowrap">
        HOLD ESC TO SKIP
      </span>
    </div>
  );
}
