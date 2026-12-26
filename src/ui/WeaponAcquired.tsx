import { useEffect } from 'react';
import { useGameStore } from '../stores/gameStore';
import { OrnamentalDivider } from './GameIcons';

/**
 * Premium centered legendary weapon acquisition banner shown briefly upon completing
 * or skipping the DIVYADHANU acquisition sequence. Auto-clears cleanly after ~4.5s.
 */
export function WeaponAcquired() {
  const visible = useGameStore((s) => s.weaponAcquiredBanner);
  const setVisible = useGameStore((s) => s.setWeaponAcquiredBanner);

  useEffect(() => {
    if (!visible) return;
    const t = window.setTimeout(() => setVisible(false), 4500);
    return () => window.clearTimeout(t);
  }, [visible, setVisible]);

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 top-[20%] z-30 pointer-events-none select-none flex flex-col items-center px-6 animate-fade-in-slow">
      <div className="relative flex flex-col items-center text-center px-10 py-6 bg-[radial-gradient(ellipse_at_center,rgba(9,11,18,0.84)_0%,rgba(9,11,18,0.52)_62%,rgba(9,11,18,0)_100%)]">
        {/* Subtle decorative inline golden bow emblem */}
        <svg
          className="w-16 h-10 mb-2 text-[#f2cf84] drop-shadow-[0_0_12px_rgba(242,207,132,0.65)]"
          viewBox="0 0 80 48"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 34C22 10 58 10 68 34"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M12 34L68 34"
            stroke="rgba(255,240,198,0.65)"
            strokeWidth="1"
          />
          <polygon points="40,10 44,16 40,22 36,16" fill="#fff0c6" />
          <circle cx="40" cy="34" r="2.2" fill="#f2cf84" />
        </svg>

        <p className="font-ui text-[10px] tracking-[0.38em] text-[#d9b263] uppercase">
          Legendary Weapon Acquired
        </p>

        <h2 className="mt-1 font-display text-4xl sm:text-5xl tracking-[0.26em] gold-metal-text">
          DIVYADHANU
        </h2>

        <OrnamentalDivider className="w-56 my-2.5" />

        <p className="font-prose italic text-base sm:text-lg text-[#ebe0cd]/92 tracking-wide">
          The Celestial Bow of the Last Guardian
        </p>

        {/* Subtle golden floating sparks */}
        <span className="menu-spark absolute -top-2 left-10 w-1 h-1 rounded-full bg-[#ffe19c]" />
        <span
          className="menu-spark absolute top-4 right-12 w-1.5 h-1.5 rounded-full bg-[#f2cf84]"
          style={{ animationDelay: '0.6s' }}
        />
        <span
          className="menu-spark absolute bottom-2 left-20 w-1 h-1 rounded-full bg-[#fff0c6]"
          style={{ animationDelay: '1.1s' }}
        />
        <span
          className="menu-spark absolute bottom-4 right-20 w-1 h-1 rounded-full bg-[#e6bf72]"
          style={{ animationDelay: '1.5s' }}
        />
      </div>
    </div>
  );
}
