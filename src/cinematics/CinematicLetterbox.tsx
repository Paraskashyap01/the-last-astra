import { useGameStore } from '../stores/gameStore';

/**
 * Smooth animated widescreen cinematic letterboxing bars shown exclusively during
 * WEAPON_ACQUISITION_CINEMATIC (never blocking gameplay or menus).
 */
export function CinematicLetterbox() {
  const active = useGameStore((s) => s.letterboxActive);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      <div
        className="fixed top-0 inset-x-0 bg-[#05060b] transition-all duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          height: active ? 'clamp(42px, 8.8vh, 88px)' : '0px',
          opacity: active ? 1 : 0,
        }}
      />
      <div
        className="fixed bottom-0 inset-x-0 bg-[#05060b] transition-all duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          height: active ? 'clamp(42px, 8.8vh, 88px)' : '0px',
          opacity: active ? 1 : 0,
        }}
      />
    </div>
  );
}
