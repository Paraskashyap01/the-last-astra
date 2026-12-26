import { Volume2, VolumeX } from 'lucide-react';
import { OrnamentalDivider, SelectionDiamond } from './GameIcons';
import { soundEngine } from '../audio/SoundEngine';

export interface MenuItemDef {
  id: string;
  label: string;
  disabled?: boolean;
  hint?: string;
}

interface MainMenuOverlayProps {
  items: MenuItemDef[];
  activeIndex: number;
  visible: boolean;
  muted: boolean;
  onHover: (idx: number) => void;
  onSelect: (idx: number) => void;
  onToggleMute: () => void;
}

const SPARK_OFFSETS = [
  { left: '14%', bottom: '22%', delay: '0s' },
  { left: '46%', bottom: '68%', delay: '0.6s' },
  { left: '72%', bottom: '30%', delay: '1.15s' },
  { left: '88%', bottom: '66%', delay: '1.75s' },
];

export function MainMenuOverlay({
  items,
  activeIndex,
  visible,
  muted,
  onHover,
  onSelect,
  onToggleMute,
}: MainMenuOverlayProps) {
  return (
    <div
      className={`fixed inset-0 z-20 grid grid-rows-[minmax(0,1fr)_auto] overflow-hidden pointer-events-none transition-opacity duration-700 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Feathered dark atmospheric scrim behind the left third for crisp legibility */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(6,9,16,0.88) 0%, rgba(6,9,16,0.68) 22%, rgba(6,9,16,0.34) 36%, rgba(6,9,16,0.06) 52%, rgba(6,9,16,0) 68%)',
        }}
      />

      {/* Subtle footer scrim inside bottom zone */}
      <div
        className="absolute inset-x-0 bottom-0 h-24 pointer-events-none"
        style={{
          background:
            'linear-gradient(0deg, rgba(6,8,14,0.72) 0%, rgba(6,8,14,0) 100%)',
        }}
      />

      {/* Row 1: Primary Left-Aligned Title & Menu Stack (responsive to BOTH vw & vh) */}
      <div
        className={`relative z-10 flex flex-col justify-center min-h-0 w-full max-w-[min(44vw,540px)] pl-[clamp(28px,5vw,92px)] pr-6 pt-[clamp(16px,3.2vh,44px)] pb-[clamp(10px,2vh,24px)] ${
          visible ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {/* Title Lockup: "THE LAST" on one crisp line above larger "ASTRA" */}
        <header className="animate-fade-in-slow shrink-0">
          <h1 className="font-display font-semibold uppercase gold-metal-text">
            <span
              className="block whitespace-nowrap leading-[1.02] tracking-[0.26em]"
              style={{ fontSize: 'clamp(1.35rem, min(2.9vw, 4.9vh), 2.75rem)' }}
            >
              THE LAST
            </span>
            <span
              className="block whitespace-nowrap leading-[0.94] tracking-[0.14em] mt-[clamp(2px,0.5vh,6px)]"
              style={{ fontSize: 'clamp(2.45rem, min(5.4vw, 9.2vh), 5.1rem)' }}
            >
              ASTRA
            </span>
          </h1>

          <OrnamentalDivider
            className="w-full max-w-[clamp(200px,22vw,310px)]"
            centered={false}
          />

          <p
            className="font-prose italic tracking-[0.02em] text-[#d9cebc]/92 leading-[1.32] max-w-[330px] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]"
            style={{
              fontSize: 'clamp(0.84rem, min(1.22vw, 2.25vh), 1.12rem)',
              marginTop: 'clamp(4px, 1vh, 10px)',
            }}
          >
            “When the gods fell silent, the weapons remained.”
          </p>
        </header>

        {/* Vertical Menu Stack — guaranteed to fit above footer at 1166x604, 1280x720, 1706x700 */}
        <nav
          aria-label="Main Menu"
          className="flex flex-col items-start shrink-0"
          style={{
            marginTop: 'clamp(12px, 3.2vh, 38px)',
            gap: 'clamp(1px, 0.55vh, 7px)',
          }}
        >
          {items.map((item, idx) => {
            const isActive = idx === activeIndex && !item.disabled;
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onMouseEnter={() => {
                  if (!item.disabled) {
                    soundEngine.unlock();
                    if (activeIndex !== idx) soundEngine.playHover();
                    onHover(idx);
                  }
                }}
                onFocus={() => {
                  if (!item.disabled) onHover(idx);
                }}
                onClick={() => {
                  if (!item.disabled) {
                    soundEngine.unlock();
                    onSelect(idx);
                  }
                }}
                style={{
                  paddingTop: 'clamp(4px, 0.85vh, 8px)',
                  paddingBottom: 'clamp(4px, 0.85vh, 8px)',
                }}
                className={`group relative flex items-center gap-3 pr-8 text-left outline-none focus-visible:outline-none transition-all duration-200 whitespace-nowrap shrink-0 ${
                  item.disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer'
                }`}
              >
                {/* Hover / Active golden hairline underline */}
                <span
                  aria-hidden="true"
                  className={`absolute left-6 bottom-0 h-[1px] w-40 gold-rule transition-all duration-250 origin-left ${
                    isActive ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
                  }`}
                />

                {/* Soft warm glow behind active option */}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute -left-2 inset-y-0 right-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(ellipse at 25% 50%, rgba(235, 178, 78, 0.16) 0%, rgba(235, 178, 78, 0) 72%)',
                    }}
                  />
                )}

                {/* Tiny golden sparks on selected option */}
                {isActive &&
                  SPARK_OFFSETS.map((sp, sIdx) => (
                    <span
                      key={sIdx}
                      aria-hidden="true"
                      className="menu-spark absolute w-[2.5px] h-[2.5px] bg-[#ffd985] rounded-full pointer-events-none shadow-[0_0_5px_rgba(255,208,108,0.85)]"
                      style={{
                        left: sp.left,
                        bottom: sp.bottom,
                        animationDelay: sp.delay,
                      }}
                    />
                  ))}

                <SelectionDiamond active={isActive} />

                <span
                  style={{ fontSize: 'clamp(0.78rem, min(1.1vw, 2.05vh), 1.04rem)' }}
                  className={`font-display leading-[1.15] tracking-[0.24em] transition-all duration-200 ${
                    isActive
                      ? 'text-[#fae1a4] translate-x-1 drop-shadow-[0_0_14px_rgba(235,176,72,0.5)]'
                      : item.disabled
                        ? 'text-[#9b9183]'
                        : 'text-[#cfc3ad] group-hover:text-[#f5d590]'
                  }`}
                >
                  {item.label}
                </span>

                {item.disabled && item.hint && (
                  <span className="font-ui text-[10px] tracking-[0.1em] text-[#9b8f7e] ml-0.5">
                    · {item.hint}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Row 2: Dedicated Non-Overlapping Footer Row with Safe Padding */}
      <footer
        className={`relative z-10 flex items-center justify-between gap-4 px-[clamp(28px,5vw,92px)] py-[clamp(10px,2vh,20px)] ${
          visible ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-3 text-[10px] sm:text-[11px] font-ui tracking-[0.12em] text-[#aba08e]/90 pointer-events-none whitespace-nowrap shrink-0">
          <span>W / S · ARROWS</span>
          <span aria-hidden="true" className="text-[#c89b49]/55">
            ·
          </span>
          <span>ENTER</span>
          <span aria-hidden="true" className="text-[#c89b49]/55">
            ·
          </span>
          <span>ESC</span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="flex items-center gap-2 px-2 py-1 text-[10px] sm:text-[11px] font-ui tracking-[0.14em] text-[#cdc1ab] hover:text-[#f5d590] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          <span>{muted ? 'SOUND OFF' : 'SOUND ON'}</span>
        </button>
      </footer>
    </div>
  );
}
