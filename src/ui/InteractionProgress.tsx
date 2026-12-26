interface InteractionProgressProps {
  progress: number; // 0..1
  label: string;
  keyLabel?: string;
}

const RADIUS = 15;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Circular golden SVG hold-progress indicator wrapping the interaction key badge
 * for [HOLD E] CLAIM DIVYADHANU.
 */
export function InteractionProgress({
  progress,
  label,
  keyLabel = 'E',
}: InteractionProgressProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const offset = CIRCUMFERENCE * (1 - clamped);

  return (
    <div className="flex items-center gap-3.5 px-5 py-2.5 bg-[#090b12]/82 backdrop-blur-sm border border-[#d6ab5a]/60 shadow-[0_8px_32px_rgba(0,0,0,0.68)]">
      <div className="relative w-9 h-9 inline-flex items-center justify-center shrink-0">
        <svg className="absolute inset-0 w-9 h-9 -rotate-90" viewBox="0 0 36 36">
          <circle
            cx="18"
            cy="18"
            r={RADIUS}
            fill="none"
            stroke="rgba(230,191,114,0.22)"
            strokeWidth="2.5"
          />
          <circle
            cx="18"
            cy="18"
            r={RADIUS}
            fill="none"
            stroke="#f4cf80"
            strokeWidth="2.5"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{
              filter: clamped > 0.02 ? 'drop-shadow(0 0 5px rgba(244,207,128,0.85))' : 'none',
            }}
          />
        </svg>
        <span className="font-display text-xs font-semibold text-[#fff1c9]">
          {keyLabel}
        </span>
      </div>
      <div className="flex flex-col">
        <span className="font-ui text-[9px] tracking-[0.26em] text-[#d4ab5b] leading-none mb-0.5">
          {clamped > 0.02 ? 'CHANNELING...' : 'HOLD'}
        </span>
        <span className="font-display text-xs tracking-[0.22em] text-[#f3e6d0] whitespace-nowrap">
          {label}
        </span>
      </div>
    </div>
  );
}
