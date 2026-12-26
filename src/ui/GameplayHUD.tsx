import { OBJECTIVE_COPY, useGameStore } from '../stores/gameStore';
import { usePlayerStore } from '../stores/playerStore';

/**
 * Minimal antique-gold gameplay HUD:
 * - Upper-left objective marker (subtle, disappears into the mood)
 * - Stamina bar hidden automatically when full (100%)
 * - Subtle pointer-lock / drag-orbit hint when mouse isn't locked
 */
export function GameplayHUD() {
  const gameState = useGameStore((s) => s.gameState);
  const objective = useGameStore((s) => s.objective);
  const pointerLocked = useGameStore((s) => s.pointerLocked);
  const stamina = usePlayerStore((s) => s.stamina);
  const maxStamina = usePlayerStore((s) => s.maxStamina);
  const exhausted = usePlayerStore((s) => s.staminaExhausted);

  if (gameState !== 'GAMEPLAY') return null;

  const obj = OBJECTIVE_COPY[objective];
  const staminaPct = Math.max(0, Math.min(100, (stamina / Math.max(1, maxStamina)) * 100));
  const showStamina = staminaPct < 99.5;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Upper-left minimalist objective */}
      <div className="absolute top-6 left-7 max-w-xs">
        <div className="flex items-center gap-2.5">
          <span className="w-1.5 h-1.5 rotate-45 bg-[#e6bf72] shadow-[0_0_8px_rgba(230,191,114,0.85)] shrink-0" />
          <p className="font-display text-[10px] tracking-[0.28em] text-[#c9a054]/90">
            {obj.label}
          </p>
        </div>
        <p className="mt-1 pl-4 font-prose text-base text-[#ede4d4]/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
          {obj.detail}
        </p>
      </div>

      {/* Bottom-center stamina bar — fades in only while depleted/regenerating */}
      <div
        className={`absolute bottom-7 left-1/2 -translate-x-1/2 w-56 transition-opacity duration-500 ${
          showStamina ? 'opacity-90' : 'opacity-0'
        }`}
      >
        <div className="h-[3px] w-full bg-black/55 border border-[#c89b49]/30 overflow-hidden">
          <div
            className="h-full transition-[width] duration-75"
            style={{
              width: `${staminaPct}%`,
              background: exhausted
                ? 'linear-gradient(90deg, #9c3d24 0%, #c9683f 100%)'
                : 'linear-gradient(90deg, #9e7330 0%, #f2cf84 100%)',
              boxShadow: exhausted
                ? '0 0 8px rgba(196,74,40,0.55)'
                : '0 0 10px rgba(242,207,132,0.55)',
            }}
          />
        </div>
      </div>

      {/* Subtle corner camera/pause whisper */}
      <div className="absolute top-6 right-7 text-right opacity-65">
        <p className="font-ui text-[10px] tracking-[0.2em] text-[#d9cebc] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
          {pointerLocked ? 'ESC — PAUSE' : 'DRAG MOUSE TO LOOK · ESC — PAUSE'}
        </p>
      </div>
    </div>
  );
}
