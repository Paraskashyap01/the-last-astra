/**
 * Minimal ancient Indian ornamental SVG motifs for THE LAST ASTRA UI.
 * Hairline antique gold geometry — zero cartoonish fills.
 */

export function AstraCrest({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="24" stroke="currentColor" strokeWidth="1" strokeOpacity="0.6" />
      <circle cx="32" cy="32" r="16" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.45" />
      <polygon
        points="32,8 50,40 14,40"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.85"
      />
      <polygon
        points="32,56 50,24 14,24"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.85"
      />
      <circle cx="32" cy="32" r="3" fill="currentColor" />
    </svg>
  );
}

export function OrnamentalDivider({
  className = 'w-full max-w-[340px]',
  centered = false,
}: {
  className?: string;
  centered?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 360 18"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={centered ? 'astraLineC' : 'astraLineL'} x1="0" y1="9" x2="360" y2="9" gradientUnits="userSpaceOnUse">
          {centered ? (
            <>
              <stop offset="0%" stopColor="#d9aa56" stopOpacity="0" />
              <stop offset="44%" stopColor="#d9aa56" stopOpacity="0.7" />
              <stop offset="56%" stopColor="#d9aa56" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#d9aa56" stopOpacity="0" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#f0ca7d" stopOpacity="0.9" />
              <stop offset="55%" stopColor="#c99642" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#c99642" stopOpacity="0" />
            </>
          )}
        </linearGradient>
      </defs>
      <line
        x1="0"
        y1="9"
        x2="360"
        y2="9"
        stroke={`url(#${centered ? 'astraLineC' : 'astraLineL'})`}
        strokeWidth="1"
      />
      {centered ? (
        <>
          <polygon points="180,2 186,9 180,16 174,9" fill="#e6bf72" />
          <polygon points="164,6 167,9 164,12 161,9" stroke="#e6bf72" strokeWidth="0.9" />
          <polygon points="196,6 199,9 196,12 193,9" stroke="#e6bf72" strokeWidth="0.9" />
        </>
      ) : (
        <>
          <polygon points="6,3 12,9 6,15 0,9" fill="#f0ca7d" />
          <polygon points="22,6 25,9 22,12 19,9" stroke="#d4a34d" strokeWidth="0.9" />
        </>
      )}
    </svg>
  );
}

export function SelectionDiamond({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 18 18"
      fill="none"
      className={`w-3.5 h-3.5 shrink-0 transition-all duration-200 ${
        active ? 'opacity-100 scale-100 text-[#f2cf84]' : 'opacity-0 scale-75 text-[#a68342]'
      }`}
      aria-hidden="true"
    >
      <polygon
        points="9,1 17,9 9,17 1,9"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <polygon points="9,5 13,9 9,13 5,9" fill="currentColor" />
    </svg>
  );
}
